package com.smartcare.appointmentservicemangodb.exception;

import feign.FeignException;
import feign.codec.DecodeException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class RemoteErrorHandler {

    @ExceptionHandler(FeignException.NotFound.class)
    public ResponseEntity<String> notFound() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Patient not found");
    }

    @ExceptionHandler(DecodeException.class)
    public ResponseEntity<String> unreadable() {
        return ResponseEntity.status(HttpStatus.FAILED_DEPENDENCY).body("Unreadable response from patient-service");
    }

    // most general: Spring picks the most specific handler first
    @ExceptionHandler(FeignException.class)
    public ResponseEntity<String> unavailable() {
        return ResponseEntity.status(HttpStatus.FAILED_DEPENDENCY).body("patient-service unavailable");
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<String> duplicateValue() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body("This value is already used (time slot or email)");
    }
}