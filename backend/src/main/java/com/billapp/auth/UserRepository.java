package com.billapp.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByTenantIdAndPhoneAndDeletedAtIsNull(UUID tenantId, String phone);
    Optional<User> findByTenantIdAndEmailAndDeletedAtIsNull(UUID tenantId, String email);
}
