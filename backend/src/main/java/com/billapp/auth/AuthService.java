package com.billapp.auth;

import com.billapp.config.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest req) {
        String phone = normalize(req.getPhone());
        String email = normalize(req.getEmail());
        if (phone == null && email == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one of phone or email is required");
        }

        String shopCode = req.getShopCode().trim().toLowerCase();
        Tenant tenant = tenantRepository.findByShopCodeAndDeletedAtIsNull(shopCode)
                .orElseGet(() -> tenantRepository.save(Tenant.builder()
                        .shopCode(shopCode)
                        .name(StringUtils.hasText(req.getShopName()) ? req.getShopName().trim() : shopCode)
                        .build()));

        if (phone != null && userRepository.findByTenantIdAndPhoneAndDeletedAtIsNull(tenant.getId(), phone).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phone already registered for this shop");
        }
        if (email != null && userRepository.findByTenantIdAndEmailAndDeletedAtIsNull(tenant.getId(), email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered for this shop");
        }

        User user = userRepository.save(User.builder()
                .tenant(tenant)
                .phone(phone)
                .email(email)
                .pinHash(passwordEncoder.encode(req.getPin()))
                .build());

        String token = jwtService.generateToken(user.getId(), tenant.getId(), tenant.getShopCode());
        return AuthDtos.AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .tenantId(tenant.getId())
                .shopCode(tenant.getShopCode())
                .shopName(tenant.getName())
                .build();
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public AuthDtos.AuthResponse loginWithPin(AuthDtos.PinLoginRequest req) {
        String shopCode = req.getShopCode().trim().toLowerCase();
        Tenant tenant = tenantRepository.findByShopCodeAndDeletedAtIsNull(shopCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        String contact = req.getContact().trim();
        User user = userRepository.findByTenantIdAndPhoneAndDeletedAtIsNull(tenant.getId(), contact)
                .or(() -> userRepository.findByTenantIdAndEmailAndDeletedAtIsNull(tenant.getId(), contact))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        Instant now = Instant.now();
        if (user.isLockoutEnabled() && user.getLockedUntil() != null && now.isBefore(user.getLockedUntil())) {
            long secondsLeft = Duration.between(now, user.getLockedUntil()).getSeconds();
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Account locked due to too many failed PIN attempts. Try again in " + Math.max(1, secondsLeft / 60) + " min.");
        }

        if (!passwordEncoder.matches(req.getPin(), user.getPinHash())) {
            handleFailedAttempt(user, now);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        // Reset failure counters on successful login
        user.setFailedAttempts(0);
        user.setFirstFailedAt(null);
        user.setLockedUntil(null);
        userRepository.save(user);

        String token = jwtService.generateToken(user.getId(), tenant.getId(), tenant.getShopCode());
        return AuthDtos.AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .tenantId(tenant.getId())
                .shopCode(tenant.getShopCode())
                .shopName(tenant.getName())
                .build();
    }

    private void handleFailedAttempt(User user, Instant now) {
        if (!user.isLockoutEnabled()) {
            return;
        }
        Instant windowStart = user.getFirstFailedAt();
        if (windowStart == null || Duration.between(windowStart, now).toMinutes() >= user.getLockoutWindowMinutes()) {
            user.setFirstFailedAt(now);
            user.setFailedAttempts(1);
        } else {
            user.setFailedAttempts(user.getFailedAttempts() + 1);
        }

        if (user.getFailedAttempts() >= user.getMaxPinAttempts()) {
            user.setLockedUntil(now.plus(Duration.ofMinutes(user.getLockoutDurationMinutes())));
            user.setFailedAttempts(0);
            user.setFirstFailedAt(null);
        }
        userRepository.save(user);
    }

    private String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    @Transactional
    public void registerWebAuthn(java.util.UUID userId, String credentialId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        user.setWebauthnCredentialId(credentialId);
        userRepository.save(user);
    }

    public String getWebAuthnCredentialId(String shopCode, String contact) {
        Tenant tenant = tenantRepository.findByShopCodeAndDeletedAtIsNull(shopCode.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        User user = userRepository.findByTenantIdAndPhoneAndDeletedAtIsNull(tenant.getId(), contact.trim())
                .or(() -> userRepository.findByTenantIdAndEmailAndDeletedAtIsNull(tenant.getId(), contact.trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (!StringUtils.hasText(user.getWebauthnCredentialId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fingerprint login is not enabled for this user");
        }
        return user.getWebauthnCredentialId();
    }

    public AuthDtos.AuthResponse loginWithWebAuthn(AuthDtos.WebAuthnLoginRequest req) {
        Tenant tenant = tenantRepository.findByShopCodeAndDeletedAtIsNull(req.getShopCode().trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));
        User user = userRepository.findByTenantIdAndPhoneAndDeletedAtIsNull(tenant.getId(), req.getContact().trim())
                .or(() -> userRepository.findByTenantIdAndEmailAndDeletedAtIsNull(tenant.getId(), req.getContact().trim()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!StringUtils.hasText(user.getWebauthnCredentialId())
                || !user.getWebauthnCredentialId().equals(req.getCredentialId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid biometric credential");
        }

        String token = jwtService.generateToken(user.getId(), tenant.getId(), tenant.getShopCode());
        return AuthDtos.AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .tenantId(tenant.getId())
                .shopCode(tenant.getShopCode())
                .shopName(tenant.getName())
                .build();
    }
}
