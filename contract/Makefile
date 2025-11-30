.PHONY: build test clean fmt check

# Default target
default: build

# Build all targets
all: fmt check test build

# Build WASM binary
build:
	cargo build --target wasm32-unknown-unknown --release

# Run tests
test:
	cargo test

# Format code
fmt:
	cargo fmt --all

# Check code without building
check:
	cargo check

# Clean build artifacts
clean:
	cargo clean

# Optimize WASM (requires wasm-opt from binaryen)
optimize: build
	@echo "Optimizing WASM..."
	@if command -v wasm-opt > /dev/null; then \
		wasm-opt -Oz target/wasm32-unknown-unknown/release/smart_rent_vault.wasm -o target/wasm32-unknown-unknown/release/smart_rent_vault_optimized.wasm; \
		echo "Optimized WASM created."; \
	else \
		echo "wasm-opt not found. Install binaryen for optimization."; \
	fi

# Deploy to testnet (requires soroban CLI)
deploy:
	soroban contract deploy \
		--wasm target/wasm32-unknown-unknown/release/smart_rent_vault.wasm \
		--network testnet \
		--source-account default
