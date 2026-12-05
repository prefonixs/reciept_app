package com.billapp.bill;

import com.billapp.config.JwtAuthFilter;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/bills")
@RequiredArgsConstructor
public class BillController {

    private final BillService billService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BillDtos.BillResponse createBill(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @Valid @RequestBody BillDtos.SaveBillRequest request) {
        return billService.createBill(principal.tenantId(), principal.userId(), request);
    }

    @GetMapping
    public List<BillDtos.BillResponse> listBills(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal) {
        return billService.listCurrentBills(principal.tenantId());
    }

    @GetMapping("/{id}")
    public BillDtos.BillResponse getBill(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @PathVariable UUID id) {
        return billService.getBill(principal.tenantId(), id);
    }

    @PutMapping("/{id}")
    public BillDtos.BillResponse updateBill(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody BillDtos.SaveBillRequest request) {
        return billService.updateBillVersion(principal.tenantId(), principal.userId(), id, request);
    }

    @GetMapping("/{id}/versions")
    public List<BillDtos.BillResponse> getVersions(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @PathVariable UUID id) {
        return billService.getVersions(principal.tenantId(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBill(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @PathVariable UUID id) {
        billService.softDeleteBill(principal.tenantId(), id);
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> downloadPdf(
            @AuthenticationPrincipal JwtAuthFilter.AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestParam(defaultValue = "A4") BillDtos.PdfSize size) {
        byte[] pdfBytes = billService.generateBillPdf(principal.tenantId(), id, size);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"bill-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }
}
