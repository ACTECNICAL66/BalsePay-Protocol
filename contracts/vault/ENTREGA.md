# Cómo incorporar este borrador

1. Copiá `contracts/vault/` y `.github/workflows/vault-ci.yml` al repositorio, conservando sus rutas. La carpeta `.github` puede estar oculta.
2. Agregá `target/` a `.gitignore` para no subir los artefactos de Rust. Si querés, incorporá también la actualización de `docs/BOVEDA-PLAN.md`.
3. Revisá el código. El paso de pruebas pasó en GitHub Actions, pero la compilación WASM falló; la corrección propuesta todavía no se ha validado. En un entorno con Rust, Stellar CLI y acceso a crates.io, ejecutá los comandos de `README.md`.
4. Cuando hagas commit y push, verificá el resultado de «Vault contract CI» en GitHub Actions. Si falla, corregí los errores antes de continuar. El contrato aún no está listo para desplegar ni usar con fondos.

Commit sugerido una vez que compile y pasen las pruebas: `feat: add experimental Soroban timelock vault`
