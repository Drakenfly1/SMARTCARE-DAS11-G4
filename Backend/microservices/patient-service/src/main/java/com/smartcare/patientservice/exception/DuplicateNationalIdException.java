package com.smartcare.patientservice.exception;

public class DuplicateNationalIdException extends RuntimeException {
    public DuplicateNationalIdException() {
        super("A patient with this national ID already exists");
    }
}
