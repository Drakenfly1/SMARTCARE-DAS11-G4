package com.smartcare.pharmacyservice.config;

import com.smartcare.pharmacyservice.client.PrescriptionClient;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@EnableFeignClients(clients = PrescriptionClient.class)
public class FeignClientConfig {
}
