package com.billapp.bill;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@Slf4j
@Service
public class BillPdfService {

    private static final DateTimeFormatter DATE_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.systemDefault());

    public byte[] generatePdf(Bill bill, BillDtos.PdfSize size) {
        Rectangle pageSize = switch (size) {
            case LETTER -> PageSize.LETTER;
            case THERMAL_80MM -> new Rectangle(226f, 800f);
            case THERMAL_58MM -> new Rectangle(164f, 800f);
            case A4 -> PageSize.A4;
        };

        float margin = (size == BillDtos.PdfSize.THERMAL_58MM || size == BillDtos.PdfSize.THERMAL_80MM) ? 8f : 24f;
        boolean compact = (size == BillDtos.PdfSize.THERMAL_58MM || size == BillDtos.PdfSize.THERMAL_80MM);

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(pageSize, margin, margin, margin, margin);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, compact ? 11 : 16);
            Font normalFont = FontFactory.getFont(FontFactory.HELVETICA, compact ? 7 : 10);
            Font boldFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, compact ? 8 : 11);

            Paragraph header = new Paragraph(bill.getTenant().getName(), titleFont);
            header.setAlignment(Element.ALIGN_CENTER);
            doc.add(header);

            Paragraph meta = new Paragraph(
                    "Date: " + DATE_FMT.format(bill.getCreatedAt()) + "  |  v" + bill.getVersion(),
                    normalFont);
            meta.setAlignment(Element.ALIGN_CENTER);
            doc.add(meta);

            if (StringUtils.hasText(bill.getCustomerName())) {
                doc.add(new Paragraph("Customer: " + bill.getCustomerName(), normalFont));
            }
            if (StringUtils.hasText(bill.getDescription())) {
                doc.add(new Paragraph("Note: " + bill.getDescription(), normalFont));
            }
            doc.add(Chunk.NEWLINE);

            PdfPTable table = new PdfPTable(new float[]{3.2f, 1f, 1.2f, 1.3f});
            table.setWidthPercentage(100);

            addHeaderCell(table, "Item", boldFont);
            addHeaderCell(table, "Qty", boldFont);
            addHeaderCell(table, "Price", boldFont);
            addHeaderCell(table, "Total", boldFont);

            for (BillItem item : bill.getItems()) {
                PdfPCell imgCell = new PdfPCell();
                imgCell.setPadding(3);
                Image img = loadImage(item.getItemImageUrl());
                if (img != null) {
                    img.scaleToFit(compact ? 70f : 180f, compact ? 24f : 40f);
                    imgCell.addElement(img);
                } else {
                    imgCell.addElement(new Phrase("[Item]", normalFont));
                }
                table.addCell(imgCell);

                table.addCell(new Phrase(item.getQty().stripTrailingZeros().toPlainString(), normalFont));
                table.addCell(new Phrase(item.getPrice() != null ? item.getPrice().toPlainString() : "-", normalFont));
                table.addCell(new Phrase(item.getTotal().toPlainString(), normalFont));
            }

            doc.add(table);
            doc.add(Chunk.NEWLINE);

            Paragraph totalP = new Paragraph("Grand Total: " + bill.getGrandTotal().toPlainString(), boldFont);
            totalP.setAlignment(Element.ALIGN_RIGHT);
            doc.add(totalP);

            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate PDF", e);
        }
    }

    private void addHeaderCell(PdfPTable table, String text, Font font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setPadding(4);
        table.addCell(cell);
    }

    private Image loadImage(String url) {
        try {
            if (!StringUtils.hasText(url)) return null;
            if (url.startsWith("/uploads/")) {
                Path p = Paths.get(url.substring(1));
                if (Files.exists(p)) {
                    return Image.getInstance(Files.readAllBytes(p));
                }
                return null;
            }
            return Image.getInstance(URI.create(url).toURL());
        } catch (Exception e) {
            log.warn("Could not load item image for PDF: {}", url);
            return null;
        }
    }
}
