package com.billapp.bill;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class BillDtos {

    public enum PdfSize {
        A4, LETTER, THERMAL_80MM, THERMAL_58MM
    }

    @Data
    public static class SaveBillItemRequest {
        private String itemImageBase64;
        private String itemImageUrl;

        @NotNull
        private BigDecimal qty;

        private BigDecimal price;

        @NotNull
        private BigDecimal total;
    }

    @Data
    public static class SaveBillRequest {
        private String customerName;
        private String description;
        private String originalImageBase64;

        @NotNull
        private BigDecimal grandTotal;

        @NotEmpty
        @Valid
        private List<SaveBillItemRequest> items;
    }

    @Data
    @Builder
    public static class BillItemResponse {
        private UUID id;
        private String itemImageUrl;
        private BigDecimal qty;
        private BigDecimal price;
        private BigDecimal total;
        private int sortOrder;
    }

    @Data
    @Builder
    public static class BillResponse {
        private UUID id;
        private int version;
        private boolean isCurrent;
        private UUID parentBillId;
        private String customerName;
        private String description;
        private BigDecimal grandTotal;
        private String originalImageUrl;
        private Instant createdAt;
        private List<BillItemResponse> items;
    }
}
