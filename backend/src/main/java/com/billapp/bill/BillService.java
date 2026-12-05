package com.billapp.bill;

import com.billapp.auth.Tenant;
import com.billapp.auth.TenantRepository;
import com.billapp.auth.User;
import com.billapp.auth.UserRepository;
import com.billapp.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BillService {

    private final BillRepository billRepository;
    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final StorageService storageService;
    private final BillPdfService billPdfService;

    @Transactional
    public BillDtos.BillResponse createBill(UUID tenantId, UUID userId, BillDtos.SaveBillRequest req) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tenant not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        String originalUrl = uploadBase64IfPresent("originals", req.getOriginalImageBase64());
        Bill bill = Bill.builder()
                .tenant(tenant)
                .createdBy(user)
                .version(1)
                .isCurrent(true)
                .customerName(req.getCustomerName())
                .description(req.getDescription())
                .grandTotal(req.getGrandTotal())
                .originalImageUrl(originalUrl)
                .build();

        addItems(bill, req.getItems());
        Bill saved = billRepository.save(bill);
        saved.setParentBillId(saved.getId());
        return toResponse(billRepository.save(saved));
    }

    @Transactional(readOnly = true)
    public List<BillDtos.BillResponse> listCurrentBills(UUID tenantId) {
        return billRepository.findByTenantIdAndIsCurrentTrueAndDeletedAtIsNullOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public Bill getBillEntity(UUID tenantId, UUID billId) {
        return billRepository.findByIdAndTenantIdAndDeletedAtIsNull(billId, tenantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill not found"));
    }

    @Transactional(readOnly = true)
    public byte[] generateBillPdf(UUID tenantId, UUID billId, BillDtos.PdfSize size) {
        Bill bill = getBillEntity(tenantId, billId);
        return billPdfService.generatePdf(bill, size);
    }

    @Transactional(readOnly = true)
    public BillDtos.BillResponse getBill(UUID tenantId, UUID billId) {
        return toResponse(getBillEntity(tenantId, billId));
    }

    @Transactional
    public BillDtos.BillResponse updateBillVersion(UUID tenantId, UUID userId, UUID billId, BillDtos.SaveBillRequest req) {
        Bill current = getBillEntity(tenantId, billId);
        current.setCurrent(false);
        billRepository.save(current);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Bill next = Bill.builder()
                .tenant(current.getTenant())
                .createdBy(user)
                .version(current.getVersion() + 1)
                .isCurrent(true)
                .parentBillId(current.getParentBillId() != null ? current.getParentBillId() : current.getId())
                .customerName(req.getCustomerName())
                .description(req.getDescription())
                .grandTotal(req.getGrandTotal())
                .originalImageUrl(current.getOriginalImageUrl())
                .build();

        addItems(next, req.getItems());
        return toResponse(billRepository.save(next));
    }

    @Transactional(readOnly = true)
    public List<BillDtos.BillResponse> getVersions(UUID tenantId, UUID billId) {
        Bill bill = getBillEntity(tenantId, billId);
        UUID rootId = bill.getParentBillId() != null ? bill.getParentBillId() : bill.getId();
        return billRepository.findByTenantIdAndParentBillIdAndDeletedAtIsNullOrderByVersionDesc(tenantId, rootId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public void softDeleteBill(UUID tenantId, UUID billId) {
        Bill bill = getBillEntity(tenantId, billId);
        bill.setDeletedAt(Instant.now());
        billRepository.save(bill);
    }

    private void addItems(Bill bill, List<BillDtos.SaveBillItemRequest> items) {
        for (int i = 0; i < items.size(); i++) {
            BillDtos.SaveBillItemRequest itemReq = items.get(i);
            String imgUrl = StringUtils.hasText(itemReq.getItemImageUrl())
                    ? itemReq.getItemImageUrl()
                    : uploadBase64IfPresent("items", itemReq.getItemImageBase64());
            bill.getItems().add(BillItem.builder()
                    .bill(bill)
                    .itemImageUrl(imgUrl != null ? imgUrl : "")
                    .qty(itemReq.getQty())
                    .price(itemReq.getPrice())
                    .total(itemReq.getTotal())
                    .sortOrder(i)
                    .build());
        }
    }

    private String uploadBase64IfPresent(String folder, String dataUrl) {
        if (!StringUtils.hasText(dataUrl)) return null;
        try {
            String base64 = dataUrl.contains(",") ? dataUrl.split(",", 2)[1] : dataUrl;
            byte[] bytes = Base64.getDecoder().decode(base64);
            return storageService.uploadBytes(folder, "jpg", bytes, "image/jpeg");
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to upload image");
        }
    }

    private BillDtos.BillResponse toResponse(Bill bill) {
        return BillDtos.BillResponse.builder()
                .id(bill.getId())
                .version(bill.getVersion())
                .isCurrent(bill.isCurrent())
                .parentBillId(bill.getParentBillId())
                .customerName(bill.getCustomerName())
                .description(bill.getDescription())
                .grandTotal(bill.getGrandTotal())
                .originalImageUrl(bill.getOriginalImageUrl())
                .createdAt(bill.getCreatedAt())
                .items(bill.getItems().stream()
                        .map(i -> BillDtos.BillItemResponse.builder()
                                .id(i.getId())
                                .itemImageUrl(i.getItemImageUrl())
                                .qty(i.getQty())
                                .price(i.getPrice())
                                .total(i.getTotal())
                                .sortOrder(i.getSortOrder())
                                .build())
                        .toList())
                .build();
    }
}
