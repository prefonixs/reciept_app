package com.billapp.auth;

import com.billapp.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(name = "phone", length = 30)
    private String phone;

    @Column(name = "email", length = 150)
    private String email;

    @Column(name = "pin_hash", nullable = false)
    private String pinHash;

    @Column(name = "webauthn_credential_id")
    private String webauthnCredentialId;

    @Builder.Default
    @Column(name = "lockout_enabled", nullable = false)
    private boolean lockoutEnabled = true;

    @Builder.Default
    @Column(name = "max_pin_attempts", nullable = false)
    private int maxPinAttempts = 3;

    @Builder.Default
    @Column(name = "lockout_window_minutes", nullable = false)
    private int lockoutWindowMinutes = 5;

    @Builder.Default
    @Column(name = "lockout_duration_minutes", nullable = false)
    private int lockoutDurationMinutes = 5;

    @Builder.Default
    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts = 0;

    @Column(name = "first_failed_at")
    private Instant firstFailedAt;

    @Column(name = "locked_until")
    private Instant lockedUntil;
}
