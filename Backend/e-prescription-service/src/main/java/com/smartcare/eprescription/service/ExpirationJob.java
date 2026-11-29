package com.smartcare.eprescription.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** ISSUED -> EXPIRED une fois validUntil depassee (toutes les heures). */
@Component
public class ExpirationJob {

    private static final Logger log = LoggerFactory.getLogger(ExpirationJob.class);

    private final PrescriptionService service;

    public ExpirationJob(PrescriptionService service) {
        this.service = service;
    }

    @Scheduled(cron = "0 0 * * * *")
    public void expire() {
        int count = service.expireOverdue();
        if (count > 0) {
            log.info("{} ordonnance(s) expiree(s)", count);
        }
    }
}
