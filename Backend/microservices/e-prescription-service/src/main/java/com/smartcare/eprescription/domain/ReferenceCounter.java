package com.smartcare.eprescription.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Compteur annuel utilise pour generer la reference ORD-AAAA-NNNNNN. */
@Entity
@Table(name = "reference_counters")
public class ReferenceCounter {

    @Id
    @Column(name = "ref_year")
    private Integer refYear;

    @Column(name = "counter_value", nullable = false)
    private long counterValue;

    protected ReferenceCounter() {
    }

    public ReferenceCounter(Integer refYear, long counterValue) {
        this.refYear = refYear;
        this.counterValue = counterValue;
    }

    public Integer getRefYear() { return refYear; }
    public long getCounterValue() { return counterValue; }
    public void setCounterValue(long counterValue) { this.counterValue = counterValue; }
}
