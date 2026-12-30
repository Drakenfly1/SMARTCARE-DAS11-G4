package com.smartcare.pharmacyservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record PrescriptionItemSummary(String medicationId, Integer quantity) {}
