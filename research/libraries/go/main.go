// One login checked by one Go library, in a new process. Prints ACCEPTED or REFUSED with the reason.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/go-jose/go-jose/v4"
	josejwt "github.com/go-jose/go-jose/v4/jwt"
	"github.com/golang-jwt/jwt/v5"
)

var list, issuer, audience, token = os.Getenv("JWKS_URL"), os.Getenv("ISSUER"), os.Getenv("AUDIENCE"), os.Getenv("TOKEN")

func goJose(ctx context.Context) error {
	answer, err := http.Get(list)
	if err != nil {
		return err
	}
	defer answer.Body.Close()
	var keys jose.JSONWebKeySet
	if err := json.NewDecoder(answer.Body).Decode(&keys); err != nil {
		return err
	}
	parsed, err := josejwt.ParseSigned(token, []jose.SignatureAlgorithm{jose.RS256})
	if err != nil {
		return err
	}
	found := keys.Key(parsed.Headers[0].KeyID)
	if len(found) == 0 {
		return errors.New("no key with this name")
	}
	var claims josejwt.Claims
	if err := parsed.Claims(found[0].Key, &claims); err != nil {
		return err
	}
	return claims.Validate(josejwt.Expected{Issuer: issuer, AnyAudience: josejwt.Audience{audience}, Time: time.Now()})
}

func goOIDC(ctx context.Context) error {
	_, err := oidc.NewVerifier(issuer, oidc.NewRemoteKeySet(ctx, list), &oidc.Config{ClientID: audience, SupportedSigningAlgs: []string{"RS256"}}).Verify(ctx, token)
	return err
}

func golangJWT(ctx context.Context) error {
	keys, err := keyfunc.NewDefaultCtx(ctx, []string{list})
	if err != nil {
		return err
	}
	_, err = jwt.Parse(token, keys.Keyfunc, jwt.WithValidMethods([]string{"RS256"}), jwt.WithIssuer(issuer), jwt.WithAudience(audience))
	return err
}

func main() {
	ctx, stop := context.WithTimeout(context.Background(), 20*time.Second)
	defer stop()
	checks := map[string]func(context.Context) error{"go-jose": goJose, "go-oidc": goOIDC, "golang-jwt": golangJWT, "jwx": jwx, "go-jwt-middleware": auth0}
	if err := checks[os.Getenv("LIBRARY")](ctx); err != nil {
		fmt.Println("REFUSED", strings.ReplaceAll(err.Error(), "\n", " "))
		return
	}
	fmt.Println("ACCEPTED")
}
