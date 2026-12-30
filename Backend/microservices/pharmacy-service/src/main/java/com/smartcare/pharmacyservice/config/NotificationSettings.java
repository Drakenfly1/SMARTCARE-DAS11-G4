package com.smartcare.pharmacyservice.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.stereotype.Component;

/** Only a non-sensitive display prefix is refreshed. */
@Component
@RefreshScope
public class NotificationSettings {
    @Value("${smartcare.notification.prefix:SmartCare Pharmacy}")
    private String prefix;

    public String getPrefix() {
        return prefix;
    }
}
