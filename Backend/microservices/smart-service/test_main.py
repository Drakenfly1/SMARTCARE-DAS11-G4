import asyncio
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import httpx
import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

import main


class AnalyticsTests(unittest.TestCase):
    def test_role_scope(self):
        self.assertEqual(main.permissions({"resource_access": {"appointment-service": {"roles": ["user"]}}}), (False, False))
        self.assertEqual(main.permissions({"resource_access": {"pharmacy-service": {"roles": ["responsable_pharmacie"]}}}), (False, True))
        self.assertEqual(main.permissions({"realm_access": {"roles": ["ADMIN"]}}), (True, False))

    def test_authenticated_role_and_invalid_tokens(self):
        private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        claims = {"sub": "test", "iss": main.ISSUER, "azp": "smartcare-frontend", "typ": "Bearer",
                  "exp": datetime.now(timezone.utc)+timedelta(minutes=2),
                  "resource_access": {"appointment-service": {"roles": ["admin"]}}}
        class Key:
            key = private.public_key()
        with patch.object(main.key_client, "get_signing_key_from_jwt", return_value=Key()):
            def auth(data):
                token = jwt.encode(data, private, algorithm="RS256")
                return main.authenticate(HTTPAuthorizationCredentials(scheme="Bearer", credentials=token))
            self.assertEqual(auth(claims)[1:], (True, False))
            with self.assertRaises(HTTPException) as ctx:
                auth({**claims, "resource_access": {"appointment-service": {"roles": ["user"]}}})
            self.assertEqual(ctx.exception.status_code, 403)
            for invalid in ({"azp": "unknown"}, {"typ": "ID"}, {"iss": "https://wrong"}, {"exp": 1}):
                with self.assertRaises(HTTPException) as ctx:
                    auth({**claims, **invalid})
                self.assertEqual(ctx.exception.status_code, 401)

    def run_collect(self, handler, admin, manager):
        cls = httpx.AsyncClient
        def dispatch(request):
            if request.url.path.endswith("/protocol/openid-connect/token"):
                self.assertEqual(request.method, "POST")
                self.assertTrue(request.headers["Authorization"].startswith("Basic "))
                self.assertIn(b"grant_type=client_credentials", request.content)
                self.assertNotIn("synthetic-user-token", request.headers["Authorization"])
                return httpx.Response(200, json={"access_token":"technical-token", "token_type":"Bearer"})
            self.assertEqual(request.method, "GET")
            self.assertEqual(request.headers["Authorization"], "Bearer technical-token")
            self.assertNotIn(b"test-secret", request.content)
            return handler(request)
        with patch.dict("os.environ", {"SMARTCARE_ANALYTICS_CLIENT_SECRET": "test-secret"}), \
             patch.object(main.httpx, "AsyncClient", side_effect=lambda **kwargs: cls(transport=httpx.MockTransport(dispatch), **kwargs)):
            return asyncio.run(main.collect("synthetic-user-token", admin, manager))

    def test_admin_and_manager_get_full_global_aggregates(self):
        today = datetime.now().date()
        data = {
            "/api/patients/analytics/summary": {"totalPatients": 32, "privateName":"Not returned"},
            "/api/appointments/analytics/summary": {
                "totalAppointments": 29,
                "appointmentStatuses": {"SCHEDULED":1,"CONFIRMED":0,"DONE":28,"CANCELLED":0,"OTHER":0},
                "dailyCompleted": {(today-timedelta(days=n)).isoformat():1 for n in range(1,29)},
                "historyDays":28,"hasFullHistory":True,"historyHours":10,"completedLast10Hours":7},
            "/api/prescriptions/analytics/summary":{"totalPrescriptions": 12},
            "/api/stocks/analytics/summary":{"totalStocks":2,"lowStocks":1},
            "/api/dispensations/analytics/summary":{"totalDispensations":900,"topMedications":[{"name":"Example","quantity":1832}]},
        }
        for admin, manager in ((False,True),(True,False)):
            seen = []
            def handle(request):
                seen.append(request.url.path)
                return httpx.Response(200, json=data[request.url.path])
            d = self.run_collect(handle, admin, manager)
            self.assertEqual(set(seen), set(data))
            self.assertEqual(d["totalPatients"],32)
            self.assertEqual(d["totalAppointments"],29)
            self.assertEqual(d["totalPrescriptions"],12)
            self.assertEqual(d["lowStocks"],1)
            self.assertEqual(d["totalDispensations"],900)
            self.assertEqual(d["topMedications"],[{"name":"Example","quantity":1832}])
            self.assertEqual(d["forecast"]["estimatedNext10Hours"],7)
            self.assertTrue(all(s["status"]=="ok" for s in d["sources"].values()))
            self.assertNotIn("privateName", str(d))

    def test_partial_failure_does_not_fake_zero(self):
        def handle(request):
            if request.url.path.endswith("/patients/analytics/summary"):
                return httpx.Response(200,json={"totalPatients":4})
            if request.url.path.endswith("/appointments/analytics/summary"):
                return httpx.Response(503)
            return httpx.Response(403)
        d = self.run_collect(handle, True, False)
        self.assertEqual(d["totalPatients"],4)
        self.assertIsNone(d["totalAppointments"])
        self.assertEqual(d["sources"]["appointments"]["status"],"unavailable")
        self.assertEqual(d["sources"]["prescriptions"]["status"],"forbidden")
        self.assertIsNone(d["totalStocks"])

    def test_invalid_summary(self):
        d = self.run_collect(lambda request: httpx.Response(200,json={"totalPatients":-1}),False,True)
        self.assertIsNone(d["totalPatients"])
        self.assertEqual(d["sources"]["patients"]["status"],"invalid_response")

    def test_no_user_permissions_and_missing_secret(self):
        with patch.dict("os.environ", {"SMARTCARE_ANALYTICS_CLIENT_SECRET":""}):
            for admin, manager, code in ((False,False,403),(False,True,503)):
                with self.assertRaises(HTTPException) as ctx:
                    asyncio.run(main.collect("user",admin,manager))
                self.assertEqual(ctx.exception.status_code, code)

    def test_forecast_requires_history(self):
        today = datetime.now().date()
        body = {"totalAppointments":28,
                "appointmentStatuses":{"DONE":28,"SCHEDULED":0,"CONFIRMED":0,"CANCELLED":0,"OTHER":0},
                "dailyCompleted":{(today-timedelta(days=n)).isoformat():1 for n in range(1,29)},
                "historyDays":28,"hasFullHistory":False}
        async def get(*args):
            return body
        with patch.object(main,"read",new=get):
            self.assertIsNone(asyncio.run(main.appointments(None))[3])

    def test_eureka_payload(self):
        d=main.eureka_payload()["instance"]
        self.assertEqual(d["app"],"SMART-SERVICE")
        self.assertEqual(d["port"]["$"],main.PORT)
        self.assertEqual(d["leaseInfo"]["renewalIntervalInSecs"],30)


if __name__ == "__main__":
    unittest.main()
