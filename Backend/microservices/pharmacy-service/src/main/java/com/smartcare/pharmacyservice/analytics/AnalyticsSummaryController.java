package com.smartcare.pharmacyservice.analytics;
import com.smartcare.pharmacyservice.model.Dispensation;
import com.smartcare.pharmacyservice.model.Stock;
import com.smartcare.pharmacyservice.repository.MedicationRepository;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
public class AnalyticsSummaryController {
    private final MongoTemplate mongo;
    private final MedicationRepository medications;
    public AnalyticsSummaryController(MongoTemplate mongo, MedicationRepository medications) {
        this.mongo=mongo;this.medications=medications;
    }
    @GetMapping("/api/stocks/analytics/summary")
    public Map<String,Long> stocks() {
        var collection=mongo.getCollection(mongo.getCollectionName(Stock.class));
        long total=collection.countDocuments();
        long low=collection.countDocuments(new Document("$expr",new Document("$lte",
            List.of("$quantity","$minimumQuantity"))));
        return Map.of("totalStocks",total,"lowStocks",low);
    }
    @GetMapping("/api/dispensations/analytics/summary")
    public Map<String,Object> dispensations() {
        var collection=mongo.getCollection(mongo.getCollectionName(Dispensation.class));
        long total=collection.countDocuments();
        List<Map<String,Object>> top=new ArrayList<>();
        for(Document row:collection.aggregate(List.of(
            new Document("$unwind","$items"),
            new Document("$group",new Document("_id","$items.medicationId")
                .append("quantity",new Document("$sum","$items.quantity"))),
            new Document("$sort",new Document("quantity",-1).append("_id",1)),
            new Document("$limit",5)))) {
            Object raw=row.get("_id");
            String name=raw!=null
                ? medications.findById(raw.toString()).map(m->m.getName()).orElse("Médicament non référencé")
                : "Médicament non référencé";
            top.add(Map.of("name",name,"quantity",((Number)row.get("quantity")).longValue()));
        }
        return Map.of("totalDispensations",total,"topMedications",top);
    }
}
