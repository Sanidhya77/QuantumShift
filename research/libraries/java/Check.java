// One login checked by one Java library, in a new process. Prints ACCEPTED or REFUSED with the reason.
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.Key;
import java.security.interfaces.RSAPublicKey;
import java.util.Set;

public class Check {
    static final String LIST = System.getenv("JWKS_URL"), ISSUER = System.getenv("ISSUER"), AUDIENCE = System.getenv("AUDIENCE"), TOKEN = System.getenv("TOKEN");
    // BARE is for research/library-attacks: no algorithm named where the library allows that, and no claim checks written here.
    static final boolean BARE = System.getenv("BARE") != null;

    static void nimbus() throws Exception {
        var processor = new com.nimbusds.jwt.proc.DefaultJWTProcessor<com.nimbusds.jose.proc.SecurityContext>();
        var keys = com.nimbusds.jose.jwk.source.JWKSourceBuilder.create(URI.create(LIST).toURL()).build();
        processor.setJWSKeySelector(new com.nimbusds.jose.proc.JWSVerificationKeySelector<>(com.nimbusds.jose.JWSAlgorithm.RS256, keys));
        processor.setJWTClaimsSetVerifier(new com.nimbusds.jwt.proc.DefaultJWTClaimsVerifier<>(AUDIENCE,
            new com.nimbusds.jwt.JWTClaimsSet.Builder().issuer(ISSUER).build(), Set.of("exp")));
        processor.process(TOKEN, null);
    }

    static void spring() {
        var decoder = org.springframework.security.oauth2.jwt.NimbusJwtDecoder.withJwkSetUri(LIST).build();
        decoder.setJwtValidator(org.springframework.security.oauth2.jwt.JwtValidators.createDefaultWithIssuer(ISSUER));
        if (!decoder.decode(TOKEN).getAudience().contains(AUDIENCE) && !BARE) throw new IllegalStateException("wrong audience");
    }

    static void jose4j() throws Exception {
        var rules = new org.jose4j.jwt.consumer.JwtConsumerBuilder().setRequireExpirationTime().setExpectedIssuer(ISSUER).setExpectedAudience(AUDIENCE)
            .setVerificationKeyResolver(new org.jose4j.keys.resolvers.HttpsJwksVerificationKeyResolver(new org.jose4j.jwk.HttpsJwks(LIST)));
        if (!BARE) rules.setJwsAlgorithmConstraints(org.jose4j.jwa.AlgorithmConstraints.ConstraintType.PERMIT, "RS256");
        rules.build().processToClaims(TOKEN);
    }

    static void auth0() throws Exception {
        var keys = new com.auth0.jwk.JwkProviderBuilder(URI.create(LIST).toURL()).build();
        var key = (RSAPublicKey) keys.get(com.auth0.jwt.JWT.decode(TOKEN).getKeyId()).getPublicKey();
        com.auth0.jwt.JWT.require(com.auth0.jwt.algorithms.Algorithm.RSA256(key, null)).withIssuer(ISSUER).withAudience(AUDIENCE).build().verify(TOKEN);
    }

    static void jjwt() throws Exception {
        var text = HttpClient.newHttpClient().send(HttpRequest.newBuilder(URI.create(LIST)).build(), HttpResponse.BodyHandlers.ofString()).body();
        var keys = io.jsonwebtoken.security.Jwks.setParser().build().parse(text).getKeys();
        io.jsonwebtoken.Jwts.parser().requireIssuer(ISSUER).requireAudience(AUDIENCE).keyLocator(header -> {
            var name = String.valueOf(header.get("kid"));
            return (Key) keys.stream().filter(key -> name.equals(key.getId())).findFirst().orElseThrow().toKey();
        }).build().parseSignedClaims(TOKEN);
    }

    public static void main(String[] args) {
        try {
            switch (System.getenv("LIBRARY")) {
                case "nimbus-jose-jwt" -> nimbus();
                case "spring-security" -> spring();
                case "jose4j" -> jose4j();
                case "auth0-java" -> auth0();
                case "jjwt" -> jjwt();
                default -> throw new IllegalArgumentException("unknown library");
            }
            System.out.println("ACCEPTED");
        } catch (Exception error) {
            Throwable cause = error;
            while (cause.getCause() != null) cause = cause.getCause();
            System.out.println("REFUSED " + error.getClass().getSimpleName() + ": " + String.valueOf(cause.getMessage()).split("\n")[0]);
        }
        System.exit(0);
    }
}
