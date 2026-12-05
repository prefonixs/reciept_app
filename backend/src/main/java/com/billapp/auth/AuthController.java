package com.billapp.auth;

import com.billapp.config.JwtAuthFilter;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private static final SecureRandom RANDOM = new SecureRandom();

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthDtos.AuthResponse register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/auth/login/pin")
    public AuthDtos.AuthResponse loginWithPin(@Valid @RequestBody AuthDtos.PinLoginRequest request) {
        return authService.loginWithPin(request);
    }

    @PostMapping("/auth/webauthn/register")
    public Map<String, String> registerWebAuthn(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @Valid @RequestBody AuthDtos.WebAuthnRegisterRequest request) {
        authService.registerWebAuthn(principal.userId(), request.getCredentialId());
        return Map.of("status", "OK");
    }

    @PostMapping("/auth/webauthn/login-options")
    public Map<String, String> webAuthnLoginOptions(
            @Valid @RequestBody AuthDtos.WebAuthnLoginOptionsRequest request) {
        String credentialId = authService.getWebAuthnCredentialId(request.getShopCode(), request.getContact());
        byte[] challengeBytes = new byte[32];
        RANDOM.nextBytes(challengeBytes);
        return Map.of(
                "challenge", Base64.getUrlEncoder().withoutPadding().encodeToString(challengeBytes),
                "credentialId", credentialId
        );
    }

    @PostMapping("/auth/webauthn/login")
    public AuthDtos.AuthResponse loginWithWebAuthn(@Valid @RequestBody AuthDtos.WebAuthnLoginRequest request) {
        return authService.loginWithWebAuthn(request);
    }
}
