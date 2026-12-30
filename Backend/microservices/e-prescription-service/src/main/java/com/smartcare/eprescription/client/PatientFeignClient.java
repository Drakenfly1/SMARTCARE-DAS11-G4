package com.smartcare.eprescription.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

/** name = nom Eureka. url reste vide pour passer par Eureka et le load balancer. */
@FeignClient(name = "patient-service", url = "${smartcare.patient-service.direct-url:}")
public interface PatientFeignClient {

    @GetMapping("/api/patients/{id}")
    PatientDto findById(@PathVariable("id") String id,
                        @RequestHeader(value = "Authorization", required = false) String authorization);
}
