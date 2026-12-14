package com.smartcare.appointmentservicemangodb.exception;

import feign.FeignException;
import feign.codec.DecodeException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class RemoteErrorHandler {

    @ExceptionHandler(FeignException.NotFound.class)
    public ResponseEntity<String> notFound() {
        return ResponseEntity.status(404).body("Patient not found");
    }

    @ExceptionHandler(DecodeException.class)
    public ResponseEntity<String> badGateway() {
        return ResponseEntity.status(502).body("Unreadable response from patient-service");
    }

    // most general: Spring picks the most specific handler first
    @ExceptionHandler(FeignException.class)
    public ResponseEntity<String> unavailable() {
        return ResponseEntity.status(503).body("patient-service unavailable");
    }
}