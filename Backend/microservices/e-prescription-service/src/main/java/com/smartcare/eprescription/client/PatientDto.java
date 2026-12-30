package com.smartcare.eprescription.client;

/** Partie utile de la reponse de patient-service (les autres champs sont ignores). */
public record PatientDto(Long id, String firstName, String lastName) {
}
