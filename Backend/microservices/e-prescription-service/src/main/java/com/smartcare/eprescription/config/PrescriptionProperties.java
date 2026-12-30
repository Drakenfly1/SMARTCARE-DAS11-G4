package com.smartcare.eprescription.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** Valeurs lues depuis le Config Server, rafraichies par POST /actuator/refresh. */
@Component
@ConfigurationProperties(prefix = "smartcare.prescription")
public class PrescriptionProperties {

    private int validityDays = 30;

    public int getValidityDays() {
        return validityDays;
    }

    public void setValidityDays(int validityDays) {
        this.validityDays = validityDays;
    }
}
