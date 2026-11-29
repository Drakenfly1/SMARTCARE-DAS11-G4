package com.smartcare.eprescription;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class EprescriptionServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(EprescriptionServiceApplication.class, args);
    }
}
