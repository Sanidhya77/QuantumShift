// One login checked by one Go library, in a new process. Prints ACCEPTED or REFUSED with the reason.
// Each library has its own file, so that one release can be built without the others.
package main

import (
	"context"
	"fmt"
	"os"
	"strings"
	"time"
)

var list, issuer, audience, token = os.Getenv("JWKS_URL"), os.Getenv("ISSUER"), os.Getenv("AUDIENCE"), os.Getenv("TOKEN")

// BARE is for research/library-attacks: no allowed algorithm is named, where the library lets you leave it out.
var bare = os.Getenv("BARE") != ""
var libraries = map[string]func(context.Context) error{}

func main() {
	ctx, stop := context.WithTimeout(context.Background(), 20*time.Second)
	defer stop()
	if err := libraries[os.Getenv("LIBRARY")](ctx); err != nil {
		fmt.Println("REFUSED", strings.ReplaceAll(err.Error(), "\n", " "))
		return
	}
	fmt.Println("ACCEPTED")
}
