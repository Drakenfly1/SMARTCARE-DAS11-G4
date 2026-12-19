package com.smartcare.patientservice.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

//Temporary comment: @RestController is used to create RESTFUL web services in Spring Boot. It combines the functionality of @Controller and @ResponseBody annotations, allowing you to handle HTTP requests and return JSON or XML responses directly from the methods in the controller class.
@RestController
public class WhoAmIController {

    @Value("${server.port}")
    private String port;

    @GetMapping("/api/patients/whoami")
    public String whoAmI() {
        return "patient-service port " + port;
    }
}