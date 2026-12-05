package com.billapp.storage;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Slf4j
@Service
public class StorageService {

    @Value("${app.storage.r2.endpoint:}")
    private String endpoint;

    @Value("${app.storage.r2.bucket:bill-app}")
    private String bucket;

    @Value("${app.storage.r2.access-key:}")
    private String accessKey;

    @Value("${app.storage.r2.secret-key:}")
    private String secretKey;

    @Value("${app.storage.r2.public-base-url:}")
    private String publicBaseUrl;

    private S3Client s3Client;
    private boolean r2Enabled = false;

    @PostConstruct
    void init() {
        if (StringUtils.hasText(endpoint) && StringUtils.hasText(accessKey) && StringUtils.hasText(secretKey)) {
            this.s3Client = S3Client.builder()
                    .endpointOverride(URI.create(endpoint))
                    .region(Region.of("auto"))
                    .credentialsProvider(StaticCredentialsProvider.create(
                            AwsBasicCredentials.create(accessKey, secretKey)))
                    .build();
            this.r2Enabled = true;
            log.info("Cloudflare R2 storage initialized for bucket '{}'", bucket);
        } else {
            log.warn("Cloudflare R2 credentials not configured; falling back to local ./uploads directory for dev");
        }
    }

    public String uploadBytes(String folder, String extension, byte[] data, String contentType) throws IOException {
        String key = folder + "/" + UUID.randomUUID() + "." + extension;

        if (r2Enabled) {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(contentType)
                    .build();
            s3Client.putObject(request, RequestBody.fromBytes(data));
            return StringUtils.hasText(publicBaseUrl)
                    ? publicBaseUrl.replaceAll("/$", "") + "/" + key
                    : key;
        }

        // Local dev fallback
        Path target = Paths.get("uploads", key);
        Files.createDirectories(target.getParent());
        Files.write(target, data);
        return "/uploads/" + key;
    }
}
