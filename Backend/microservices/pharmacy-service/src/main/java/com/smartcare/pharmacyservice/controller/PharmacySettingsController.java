package com.smartcare.pharmacyservice.controller;

import com.smartcare.pharmacyservice.config.NotificationSettings;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class PharmacySettingsController {
    private final NotificationSettings settings;
    public PharmacySettingsController(NotificationSettings settings) {
        this.settings = settings;
    }

    @GetMapping("/api/stocks/settings")
    @PreAuthorize("hasRole('RESPONSABLE_PHARMACIE')")
    public Map<String, String> settings() {
        return Map.of("notificationPrefix", settings.getPrefix());
    }
}
