package com.billapp.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Builder;
import lombok.Data;

import java.util.UUID;

public class AuthDtos {

    @Data
    public static class RegisterRequest {
        @NotBlank(message = "Shop code is required")
        private String shopCode;

        private String shopName;

        private String phone;
        private String email;

        @NotBlank(message = "PIN is required")
        @Pattern(regexp = "^\\d{4,6}$", message = "PIN must be 4 to 6 digits")
        private String pin;
    }

    @Data
    public static class PinLoginRequest {
        @NotBlank(message = "Shop code is required")
        private String shopCode;

        @NotBlank(message = "Phone or email is required")
        private String contact;

        @NotBlank(message = "PIN is required")
        private String pin;
    }

    @Data
    @Builder
    public static class AuthResponse {
        private String token;
        private UUID userId;
        private UUID tenantId;
        private String shopCode;
        private String shopName;
    }

    @Data
    public static class WebAuthnRegisterRequest {
        @NotBlank(message = "Credential ID is required")
        private String credentialId;
    }

    @Data
    public static class WebAuthnLoginOptionsRequest {
        @NotBlank(message = "Shop code is required")
        private String shopCode;
        @NotBlank(message = "Phone or email is required")
        private String contact;
    }

    @Data
    public static class WebAuthnLoginRequest {
        @NotBlank(message = "Shop code is required")
        private String shopCode;
        @NotBlank(message = "Phone or email is required")
        private String contact;
        @NotBlank(message = "Credential ID is required")
        private String credentialId;
    }
}
