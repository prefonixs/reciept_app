package com.billapp.storage;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
public class StorageService {

    @Value("${app.storage.cloudinary.cloud-name:}")
    private String cloudName;

    @Value("${app.storage.cloudinary.api-key:}")
    private String apiKey;

    @Value("${app.storage.cloudinary.api-secret:}")
    private String apiSecret;

    private final RestTemplate restTemplate = new RestTemplate();
    private boolean cloudinaryEnabled = false;

    @PostConstruct
    void init() {
        if (StringUtils.hasText(cloudName) && StringUtils.hasText(apiKey) && StringUtils.hasText(apiSecret)) {
            this.cloudinaryEnabled = true;
            log.info("Cloudinary storage initialized for cloud '{}'", cloudName);
        } else {
            log.warn("Cloudinary credentials not configured; falling back to local ./uploads directory for dev");
        }
    }

    public String uploadBytes(String folder, String extension, byte[] data, String contentType) throws IOException {
        if (cloudinaryEnabled) {
            return uploadToCloudinary("bill-app/" + folder, extension, data);
        }

        // Local dev fallback
        String key = folder + "/" + UUID.randomUUID() + "." + extension;
        Path target = Paths.get("uploads", key);
        Files.createDirectories(target.getParent());
        Files.write(target, data);
        return "/uploads/" + key;
    }

    @SuppressWarnings("unchecked")
    private String uploadToCloudinary(String folder, String extension, byte[] data) throws IOException {
        long timestamp = Instant.now().getEpochSecond();
        String toSign = "folder=" + folder + "&timestamp=" + timestamp + apiSecret;
        String signature = sha1Hex(toSign);

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource(data) {
            @Override
            public String getFilename() {
                return UUID.randomUUID() + "." + extension;
            }
        });
        body.add("api_key", apiKey);
        body.add("timestamp", String.valueOf(timestamp));
        body.add("folder", folder);
        body.add("signature", signature);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);

        String url = "https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload";
        Map<String, Object> response = restTemplate.postForObject(url, new HttpEntity<>(body, headers), Map.class);
        if (response == null || !response.containsKey("secure_url")) {
            throw new IOException("Cloudinary upload failed");
        }
        return (String) response.get("secure_url");
    }

    private String sha1Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] bytes = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new RuntimeException("SHA-1 failed", e);
        }
    }
}
