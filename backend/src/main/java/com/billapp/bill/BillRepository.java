package com.billapp.bill;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BillRepository extends JpaRepository<Bill, UUID> {
    List<Bill> findByTenantIdAndIsCurrentTrueAndDeletedAtIsNullOrderByCreatedAtDesc(UUID tenantId);
    Optional<Bill> findByIdAndTenantIdAndDeletedAtIsNull(UUID id, UUID tenantId);
    List<Bill> findByTenantIdAndParentBillIdAndDeletedAtIsNullOrderByVersionDesc(UUID tenantId, UUID parentBillId);
}
