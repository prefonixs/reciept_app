package com.billapp.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {
    Optional<Tenant> findByShopCodeAndDeletedAtIsNull(String shopCode);
    boolean existsByShopCodeAndDeletedAtIsNull(String shopCode);
}
