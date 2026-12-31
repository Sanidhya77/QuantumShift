<?php
// One login checked by one PHP library, in a new process. Prints ACCEPTED or REFUSED with the reason.
error_reporting(E_ALL & ~E_DEPRECATED);
require getenv('MODULES').'/vendor/autoload.php';

$text = file_get_contents(getenv('JWKS_URL'));
$token = getenv('TOKEN');
try {
    if (getenv('LIBRARY') === 'php-jwt') {
        $claims = (array) Firebase\JWT\JWT::decode($token, Firebase\JWT\JWK::parseKeySet(json_decode($text, true)));
    } else {
        $keys = Jose\Component\Core\JWKSet::createFromJson($text);
        $algorithms = new Jose\Component\Core\AlgorithmManager([new Jose\Component\Signature\Algorithm\RS256()]);
        $login = (new Jose\Component\Signature\Serializer\CompactSerializer())->unserialize($token);
        if (!(new Jose\Component\Signature\JWSVerifier($algorithms))->verifyWithKeySet($login, $keys, 0)) throw new RuntimeException('no key fits');
        $claims = json_decode($login->getPayload(), true);
        if (getenv('START_TIME')) {
            $clock = new class implements Psr\Clock\ClockInterface { public function now(): DateTimeImmutable { return new DateTimeImmutable(); } };
            (new Jose\Component\Checker\ClaimCheckerManager([new Jose\Component\Checker\NotBeforeChecker($clock)]))->check($claims);
        }
    }
    // BARE is for research/library-attacks: only what the library checks by itself.
    if (!getenv('BARE') && ($claims['iss'] !== getenv('ISSUER') || $claims['aud'] !== getenv('AUDIENCE') || $claims['exp'] < time())) throw new RuntimeException('wrong claims');
    echo "ACCEPTED\n";
} catch (Throwable $error) {
    echo 'REFUSED '.get_class($error).': '.strtok($error->getMessage(), "\n")."\n";
}
