package com.kozikwlodarski.backendgymflex.service;

import com.kozikwlodarski.backendgymflex.event.ClassCancelledEvent;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Component
public class ClassCancellationNotificationService {
    private static final Locale POLISH = Locale.forLanguageTag("pl-PL");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", POLISH);
    private static final DateTimeFormatter HOUR = DateTimeFormatter.ofPattern("HH:mm", POLISH);

    private final JavaMailSender mailSender;
    private final String from;

    public ClassCancellationNotificationService(JavaMailSender mailSender,
                                                @Value("${spring.mail.from}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void notifyParticipants(ClassCancelledEvent event) {
        for (ClassCancelledEvent.Participant participant : event.participants()) {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(participant.email());
            message.setSubject("Odwołanie zajęć: " + event.classTitle());
            message.setText(body(event, participant));
            mailSender.send(message);
        }
    }

    private static String body(ClassCancelledEvent event, ClassCancelledEvent.Participant participant) {
        String when = DAY.format(event.startTime()) + ", "
                + HOUR.format(event.startTime()) + "–" + HOUR.format(event.endTime());
        return """
                Cześć, %s!

                Z przykrością informujemy, że zajęcia „%s” zostały odwołane.

                Termin: %s
                Trener: %s

                Twoja rezerwacja na te zajęcia została anulowana – nie musisz nic więcej robić.
                Zajrzyj do grafiku w GymFlex i wybierz inne zajęcia, na pewno znajdziesz coś dla siebie.

                Do zobaczenia na sali!
                Zespół GymFlex
                """.formatted(participant.firstName(), event.classTitle(), when, event.trainerName());
    }
}
