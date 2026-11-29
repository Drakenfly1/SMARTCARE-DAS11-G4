package com.smartcare.eprescription.dto;

import java.time.Instant;

/** Format d'erreur commun a tous les services SmartCare : { status, message, timestamp }. */
public record ErrorResponse(int status, String message, Instant timestamp) {

    public static ErrorResponse of(int status, String message) {
        return new ErrorResponse(status, message, Instant.now());
    }
}
