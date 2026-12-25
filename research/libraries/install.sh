#!/bin/bash
# Installs every library twice: the newest version on 25 December 2026, and the newest version on 24 December 2024.
# Needs Node.js, Python, Go, Java 17 with Maven, Ruby with Bundler, PHP with Composer, .NET 8 and Rust. Tested on Ubuntu 24.04.
#
#   bash research/libraries/install.sh tmp/libraries
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; target=$(cd "$1" && pwd)

install() { # folder, then one version for each library in the order below
  local to=$target/$1; shift
  local jose=$1 jsonwebtoken=$2 jwksrsa=$3 express=$4 fast=$5 getjwks=$6 aws=$7 nodejose=$8; shift 8
  local pyjwt=$1 pythonjose=$2 authlib=$3 joserfc=$4 jwcrypto=$5; shift 5
  local gojose=$1 oidc=$2 golang=$3 keyfunc=$4 jwx=$5 middleware=$6; shift 6
  local nimbus=$1 spring=$2 web=$3 jose4j=$4 jwks=$5 javajwt=$6 jjwt=$7; shift 7
  local rubyjwt=$1 jsonjwt=$2 phpjwt=$3 webtoken=$4 dotnet=$5 rust=$6
  mkdir -p "$to"/{node,go,java,ruby,php,dotnet,rust/src}

  cd "$to/node"; echo '{"private":true}' > package.json
  npm install --ignore-scripts --no-audit --no-fund --silent "jose@$jose" "jsonwebtoken@$jsonwebtoken" "jwks-rsa@$jwksrsa" "express-oauth2-jwt-bearer@$express" "fast-jwt@$fast" "get-jwks@$getjwks" "aws-jwt-verify@$aws" "node-jose@$nodejose"

  python3 -m venv "$to/python"
  "$to/python/bin/pip" install -q --disable-pip-version-check "pyjwt[crypto]==$pyjwt" "python-jose[cryptography]==$pythonjose" "authlib==$authlib" "joserfc==$joserfc" "jwcrypto==$jwcrypto"

  cd "$to/go"; cp "$here/go/main.go" "$here/go/$(basename "$to")/changed.go" .
  [ -f go.mod ] || go mod init check 2>/dev/null
  go get "github.com/go-jose/go-jose/v4@v$gojose" "github.com/coreos/go-oidc/v3@v$oidc" "github.com/golang-jwt/jwt/v5@v$golang" "github.com/MicahParks/keyfunc/v3@v$keyfunc" "github.com/lestrrat-go/jwx/v${jwx%%.*}@v$jwx" "github.com/auth0/go-jwt-middleware/v${middleware%%.*}@v$middleware" 2>/dev/null
  go mod tidy 2>/dev/null; go build -o check .

  cd "$to/java"; cp "$here/java/Check.java" .
  dependency() { echo "<dependency><groupId>$1</groupId><artifactId>$2</artifactId><version>$3</version></dependency>"; }
  { echo '<project xmlns="http://maven.apache.org/POM/4.0.0"><modelVersion>4.0.0</modelVersion><groupId>check</groupId><artifactId>check</artifactId><version>0</version><properties><maven.compiler.release>17</maven.compiler.release><project.build.sourceEncoding>UTF-8</project.build.sourceEncoding></properties><dependencies>'
    dependency com.nimbusds nimbus-jose-jwt "$nimbus"; dependency org.springframework.security spring-security-oauth2-jose "$spring"; dependency org.springframework spring-web "$web"
    dependency org.bitbucket.b_c jose4j "$jose4j"; dependency com.auth0 jwks-rsa "$jwks"; dependency com.auth0 java-jwt "$javajwt"
    dependency io.jsonwebtoken jjwt-api "$jjwt"; dependency io.jsonwebtoken jjwt-impl "$jjwt"; dependency io.jsonwebtoken jjwt-jackson "$jjwt"; dependency org.slf4j slf4j-nop 2.0.17
    echo '</dependencies><build><sourceDirectory>.</sourceDirectory></build></project>'; } > pom.xml
  mvn -q -B ${MAVEN_SETTINGS:+-s "$MAVEN_SETTINGS"} compile dependency:copy-dependencies -DoutputDirectory=lib

  cd "$to/ruby"; printf 'source "https://rubygems.org"\ngem "jwt", "%s"\ngem "json-jwt", "%s"\n' "$rubyjwt" "$jsonjwt" > Gemfile
  bundle config set --local path vendor > /dev/null; bundle install --quiet

  cd "$to/php"; composer require --no-interaction --no-scripts --quiet "firebase/php-jwt:$phpjwt" "web-token/jwt-library:$webtoken"

  cd "$to/dotnet"; cp "$here/dotnet/Program.cs" .
  echo "<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><Nullable>enable</Nullable><ImplicitUsings>enable</ImplicitUsings></PropertyGroup><ItemGroup><PackageReference Include=\"Microsoft.IdentityModel.JsonWebTokens\" Version=\"$dotnet\" /></ItemGroup></Project>" > check.csproj
  dotnet build -v q -c Release -o out > build.log

  cd "$to/rust"; cp "$here/rust/src/main.rs" src/
  local features=''; [ "${rust%%.*}" -ge 10 ] && features=', features = ["aws_lc_rs"]'
  printf '[package]\nname = "check"\nversion = "0.0.0"\nedition = "2021"\n\n[dependencies]\njsonwebtoken = { version = "=%s"%s }\nserde_json = "1"\n' "$rust" "$features" > Cargo.toml
  cargo build --quiet --release
}

install now  6.3.1 9.0.3 4.1.0 1.11.0 6.3.8 11.0.3 5.2.1 2.2.0  2.15.1 3.5.0 1.10.0 1.8.0 1.6.4  4.1.9 3.22.0 5.4.0 3.9.2 3.5.2 3.4.1 \
             10.11.1 7.2.1 7.1.1 0.9.7 0.24.3 4.6.2 0.13.0  3.5.0 1.17.2 7.3.1 4.4.0 8.26.0 12.0.0
install 2024 5.9.6 9.0.2 3.1.0 1.6.0 5.0.2 11.0.0 4.0.1 2.2.0  2.10.1 3.3.0 1.4.0 1.0.1 1.5.6  4.0.4 3.11.0 5.2.1 3.3.5 2.1.3 2.2.2 \
             9.48 6.4.2 6.2.1 0.9.6 0.22.1 4.4.0 0.12.6  2.9.3 1.16.7 6.10.2 4.0.1 8.3.0 9.3.0
