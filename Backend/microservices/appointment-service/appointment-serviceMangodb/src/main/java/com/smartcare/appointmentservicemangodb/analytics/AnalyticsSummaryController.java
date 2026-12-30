package com.smartcare.appointmentservicemangodb.analytics;
import com.smartcare.appointmentservicemangodb.model.Appointment;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
public class AnalyticsSummaryController {
    private final MongoTemplate mongo;
    public AnalyticsSummaryController(MongoTemplate mongo) {this.mongo=mongo;}
    @GetMapping("/api/appointments/analytics/summary")
    public Map<String,Object> summary() {
        var collection=mongo.getCollection(mongo.getCollectionName(Appointment.class));
        Map<String,Long> statuses=new LinkedHashMap<>();
        for(String s:List.of("SCHEDULED","CONFIRMED","DONE","CANCELLED","OTHER")) statuses.put(s,0L);
        long total=0L;
        Date earliest=null;
        for(Document row:collection.aggregate(List.of(
                new Document("$group",new Document("_id","$status")
                    .append("count",new Document("$sum",1))
                    .append("earliest",new Document("$min","$dateTime")))))) {
            Object raw=row.get("_id");
            String key=raw instanceof String && statuses.containsKey(raw)? (String)raw:"OTHER";
            long count=((Number)row.get("count")).longValue();
            statuses.merge(key,count,Long::sum);
            total+=count;
            if(row.get("earliest") instanceof Date dt && (earliest==null || dt.before(earliest))) earliest=dt;
        }
        ZoneId zone=ZoneId.systemDefault();
        LocalDate today=LocalDate.now(zone), start=today.minusDays(28);
        String mongoZone=zone.getRules().isFixedOffset()
                ? zone.getRules().getOffset(java.time.Instant.now()).getId() : zone.getId();
        if("Z".equals(mongoZone)) mongoZone="UTC";
        Date from=Date.from(start.atStartOfDay(zone).toInstant());
        Date until=Date.from(today.atStartOfDay(zone).toInstant());
        Map<String,Long> days=new LinkedHashMap<>();
        for(int i=0;i<28;i++) days.put(start.plusDays(i).toString(),0L);
        for(Document row:collection.aggregate(List.of(
                new Document("$match",new Document("status","DONE")
                    .append("dateTime",new Document("$gte",from).append("$lt",until))),
                new Document("$group",new Document("_id",new Document("$dateToString",
                    new Document("format","%Y-%m-%d").append("date","$dateTime")
                        .append("timezone",mongoZone)))
                    .append("count",new Document("$sum",1)))))) {
            String day=row.getString("_id");
            if(days.containsKey(day)) days.put(day,((Number)row.get("count")).longValue());
        }

        Map<String,Object> result=new LinkedHashMap<>();
        // Historique glissant des 10 dernières heures
        java.time.Instant now = java.time.Instant.now();

        Date start10h = Date.from(
                now.minus(java.time.Duration.ofHours(10))
        );

        Date end10h = Date.from(now);

        long completedLast10Hours = collection.countDocuments(
                new Document("status", "DONE")
                        .append("dateTime",
                                new Document("$gte", start10h)
                                        .append("$lt", end10h))
        );

        result.put("historyHours", 10);
        result.put("completedLast10Hours", completedLast10Hours);
        result.put("totalAppointments",total);
        result.put("appointmentStatuses",statuses);
        result.put("dailyCompleted",days);
        result.put("historyDays",28);
        result.put("hasFullHistory",earliest!=null && !earliest.after(from));
        return result;
    }
}
