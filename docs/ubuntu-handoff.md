# Thru Trace · Ubuntu geliştirme devri

Bu belge önceki geliştirme ortamının tarihsel kaydıdır. Komutlar depo kökünden çalıştırılır. Güncel kurulum için [README](../README.md) dosyasını kullanın.

## Faz 2C · 23 Aralık 2026 UTC

[Betanet hazırlığı](betanet-deployment.md) tamamlandı. Proje kökünde `node program/betanet/deploy.mjs` yalnızca kontrol ve komut önizlemesi yapar. Ağdaki adlar henüz ayrılmadı. Program dağıtılmadı.

## Faz 2B · 23 Aralık 2026 UTC

[Çalışma zamanı doğrulaması ve dağıtım planı](runtime-validation.md) güncel durumu açıklar. GNU SIM hatası `c.beqz` komutuyla tekrar üretildi. Dört çevrimdışı adaptör testi geçti. Gerçek ThruVM için erişilebilir bir geliştirme ağı ve dağıtılmış program gerekiyor. Dağıtım yapılmadı.

## Faz 2A · 23 Aralık 2026 UTC

- `src/trace/` gerçek Betanet verilerini salt okunur inceler. `/lab` önceki 3B simülasyonu açar.
- [C motoru ve doğrudan çağrı adaptörü](state-engine.md) resmî Thru 0.5.7 C SDK, picolibc ve RISC-V GCC 15.2.0 ile bağlandı. [Kurulum ve arşiv doğrulaması](development-environment.md) proje içindeki `.qa/ubuntu/` dizinini kullanıyor.
- Çıktı `program/build/thruvm/bin/thru_trace_c.bin`, 5.384 bayt. SHA-256 değeri `723b9159f3a5a9c0a07bce4674adaf1d1a5bfba6f5fca06383a737f809886cf1`. Aynı kaynak ve araçlarla iki ayrı çıktı dizininde üretilen dosyalar bayt düzeyinde aynı.
- **ThruVM üzerinde çalıştırma doğrulanmadı.** Aşağıdaki testler çevrimdışı yapıldı. Cüzdan oluşturulmadı, özel anahtar okunmadı, imzalama, yayınlama, dağıtım ve harcama yapılmadı.

## Test sonuçları

| Denetim | Ubuntu sonucu |
| --- | --- |
| npm ve web uygulaması | `npm ci` tamamlandı, 8/8 test geçti. TypeScript ve Vite derlemesi başarılı. Inspector paketinin 500 kB eşiğini aştığı uyarısı sürüyor. |
| Yerel C17 | GCC ile 142/142 kontrol geçti. |
| ABI | 3/3 test geçti. Thru CLI `0.5.7+e06bf265` dokuz tipi analiz etti. Motor 25, hesap 58, olay 37 bayt. |
| WASM | Dış bağımlılığı olmayan modülde BigInt modeliyle 220/220 çağrı geçti. |
| WASI | Aynı 142 C kontrolü geçti. Node.js deneysel WASI uyarısı verdi. |
| RISC-V C testleri | GNU SIM 17.1 başlangıçta `0x10fa4` adresinde desteklenmeyen komutla durdu. Aynı test ELF'i QEMU 8.2.2 ile 142/142 kontrolü geçti. Yalnızca motor ve protokol çalıştı. |
| Thru programı | ELF64, little-endian, RISC-V, `_start=0x3000000`, `start=0x3000060`. Çözümlenmemiş sembol yok. Başlık, son sekiz bayt ve ELF'ten çıkarılan ikiliyle birebir eşleşme doğrulandı. |
| ThruVM | Proje ve SDK için `unit-test` ve `run-unit-test` hedefleri çalıştırıldı. Her biri `Nothing to be done` döndürdü. Çalışan VM testi sayısı sıfır. |

## Bu makinede yeniden çalıştırma

Yeni bir Bash oturumunda proje kökünden başlayın. Bağımlılıklar hazırdır. Temiz npm kurulumu gerekirse ortamı yükledikten sonra `npm ci` çalıştırın.

```bash
# Run from the repository root
source .qa/ubuntu/env.sh
npm test
npm run build
cd program
make -f host.mk test abi wasm wasi
make -f adapter.mk adapter
HOME="$PWD/../.qa/ubuntu/cli-home" thru --quiet abi analyze --files trace.abi.yaml
make -f GNUmakefile
make -f GNUmakefile check-binary
make -f GNUmakefile unit-test
make -f GNUmakefile run-unit-test
```

Ek RV64 motor testi için `program/` içinde aşağıdaki komutları kullanın. Bu komutlar program adaptörünü veya zincir sistem çağrılarını çalıştırmaz.

```bash
"$RISCV_TOOLCHAIN_ROOT/bin/riscv64-unknown-elf-gcc" -std=c17 -Wall -Wextra \
  -Wpedantic -Wconversion -Werror -O2 -Itrace -specs=sim.specs \
  tests/test_engine.c trace/engine.c trace/protocol.c -o build/test-engine-rv.elf
qemu-riscv64 build/test-engine-rv.elf
```

## Doğrulama sınırı

[Genel VM sayfası](https://thru.org/docs/spec/vm/overview/) dört baytlık son alan belirtiyor. [Ayrıntılı biçim tanımı](https://thru.org/docs/spec/vm/executable-format/) ve [0.5.7 bağlayıcı betiği](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/config/link.ld) sekiz sıfır baytında birleşiyor. [Statik denetim](../program/tests/check-binary.mjs) bu iki kaynağa dayanıyor.

İncelenen CLI, SDK ve araç zincirinde bu programa işlem ve hesap bağlamı sağlayan yerel bir ThruVM çalıştırıcısı bulunamadı. [Hata ayıklama kılavuzundaki](https://thru.org/docs/program-development/debugging/) tekrar oynatma mevcut bir işlem gerektiriyor. Sonraki entegrasyon adımı uygun VM ortamında hesap oluşturma kanıtını, yetki ve sahiplik kontrollerini, olay baytlarını ve hata sonrası geri almayı sınamaktır. Multicall ve dağıtım kapsam dışındadır.
