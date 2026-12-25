package main

import (
	"context"

	"github.com/coreos/go-oidc/v3/oidc"
)

func init() { libraries["go-oidc"] = goOIDC }

func goOIDC(ctx context.Context) error {
	_, err := oidc.NewVerifier(issuer, oidc.NewRemoteKeySet(ctx, list), &oidc.Config{ClientID: audience, SupportedSigningAlgs: []string{"RS256"}}).Verify(ctx, token)
	return err
}
