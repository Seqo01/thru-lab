# Faz 2D · İlk Initialize(9) neden durdu?

[Betanet işlem kaydı](https://scan.thru.org/tx/tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C?network=betanet) · zincir 2 · slot 12.475.134 · blok ofseti 168.

**Kesin bulgu** — Program `tsys_account_create` çağrısından sıfır dışında bir değer aldı ve `TRACE_CREATE_FAILED` ile geri döndü. [C kodu](../program/trace/program.c#L65) alt kodu kaybettiği için makbuz tek başına hangi syscall hatasının oluştuğunu göstermiyor.

**En güçlü açıklama** — Eski önizleme akışı kanıtı önceden alıp işlem verisine sabitliyordu. CLI çalışırken yeni başlangıç slotu seçti, fakat opak hex içindeki kanıtı yenilemedi. Bu denemede kanıt CLI başlangıcında 461, yürütmede 464 slot gerideydi. Başlangıçtan yürütmeye yalnızca 3 slot geçti. `expiry_after = 100` işlemin ömrüdür. Süresini artırmak eski kanıtı yenilemez.

## Makbuz ve kanıt

| Alan | Ölçüm |
|---|---|
| İmza | `tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C` |
| Kanıt slotu | 12.474.670 |
| İşlem başlangıcı | 12.475.131 |
| Yürütme | 12.475.134 · kanıt slotundan yaklaşık 107,9 saniye sonra |
| Yürütme slotuna sabitlenmiş GetStateRoots | 12.474.878–12.475.134 arası 257 kök. Kanıt bu aralığın 208 slot gerisinde. |
| Başlık | Ham gövdede zincir 2, SDK çözümünde 2. RPC’nin ayrı header alanı 0 döndü. |
| VM / program | `-765 VM_REVERT`, hata program dizini 1, `user_error_code = 15` |
| Yürütme | `0xfffffffffffffffc` → işaretli i64 `-4 SIGFAULT` |
| Gerçek tüketim | 36.468 CU, 1 MU, 0 SU. Talepler sırasıyla 1.000.000, 64, 1. |
| Bakiye ve nonce | Ücret 0, 10.000 → 10.000 ham birim, nonce 1 → 2 |
| Kalıcı sonuç | Slot 12.475.133 ve 12.475.134'te durum hesabı yok. İnceleme sırasında güncel okumada da yok. Olay sayısı 0. |

[QueryService](https://thru.org/docs/api-ref/grpc/services/query-service/) ile tarihsel okumalar yapıldı. [SDK 0.5.7 protokolü](https://github.com/Unto-Labs/thru/blob/v0.5.7/proto/thru/services/v1/query_service.proto#L1038) yeniden yürütmeye yönelik bu kök aralığını tanımlar. RPC’nin döndürdüğü aralık tek başına doğrulayıcının kesin kabul sınırını veya syscall dönüş kodunu kanıtlamaz. `INVALID_PROOF_SLOT (-33)` en kuvvetli adaydır. Kimlikli iz gelmeden alt kod açık kalır.

## Baytlar ve yetki

SDK `verifyWithDomain` ile işlem gövdesinin son 64 baytındaki mevcut imza, gövdenin geri kalanı ve açık ödeyen adresi doğrulandı. İşlemin hesap sırası [SDK hesap dizinleriyle](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/sdk/thru-ts-client-sdk/domain/transactions/execution-errors.ts) eşleşti.

| Dizin | İşlev | Açık adres |
|---|---|---|
| 0 | Ödeyen ve yetkili trace-a | `tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud` |
| 1 | Thru Trace programı | `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V` |
| 2 | Tek yazılabilir ek hesap | `tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7` |

Ek salt okunur hesap yok. SDK, kalıcı PDA adresini program ve ödeyenin 32 açık baytı ile aynı türetti. C girişindeki indeks, yazılabilirlik, yetki, PDA, yokluk ve kanıt boyutu denetimleri oluşturma çağrısından önce geçti. Dağıtım yetkilisinin imzası gerekmiyor.

| Bayt aralığı | Hex | Anlam |
|---|---|---|
| 0 | `01` | Initialize |
| 1–2 | `0200` | Yazılabilir hesap 2 |
| 3–10 | `0900000000000000` | u64 LE başlangıç 9 |
| 11–14 | `68000000` | u32 LE kanıt boyutu 104 |
| 15–22 | `2e59be0000000080` | Üst iki bit 2, alt 62 bit slot 12.474.670 |
| 23–118 | 96 adet `00` | Yol bitleri ve iki yaprak alanı |

[Resmî kanıt biçimi](https://thru.org/docs/spec/accounts/account-compression/) ve yerel ABI ile çözümlendi. Aynı PDA ve tarihsel slotla yeniden üretilen kanıt, talimatın 104 baytlık son bölümüyle eşleşti. Yeniden kodlanan 119 baytın tamamı gerçek işlemle aynı. Sıfır dolu son bölüm geçersizlik kanıtı değildir.

## Hata kodu katmanları

- [protocol.h](../program/trace/protocol.h#L13) ve [trace.abi.yaml](../program/trace.abi.yaml#L195) içinde pozitif 15 uygulamanın `create_failed` kodudur. [SDK syscall tablosundaki](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/rust/core/src/syscall.rs#L498) negatif `-15` ise hesap zaten var anlamına gelir. İşlemde bu alt kod gözlenmedi.
- [SDK C sarmalayıcısı](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/c/tn_sdk_syscall.c#L59) `a7=4` ile [account_create](https://thru.org/docs/spec/vm/syscalls/account_create/) çağırır. Sonucu `a0` üzerinden döndürür. Dağıtılan ikilinin yerel ELF eşinde `0x3000e20` ecall, `0x30002a8` sıfır dışı dönüş dalı, `0x300032a` ise `li a0,15` komutudur. `tsdk_revert(15)` asıl alt kodun üzerine yazar.
- [SDK yürütme kodları](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/sdk/thru-ts-client-sdk/domain/transactions/execution-errors.ts) uyarınca `-4` genel durma kodudur. Bu işlem veri yazma ve olay aşamasına ulaşmadı. Yazma sonrası geri alma henüz doğrulanmadı.

## Yeniden inceleme ve kimlikli iz

Ubuntu proje kökünde aşağıdaki iki betik yalnızca okuma yapar. İlki tarihsel RPC ve ABI denetimidir. İkincisi [DebugReExecute](https://thru.org/docs/api-ref/grpc/services/debug-service/) üzerinden tek bir kesinleşmiş imzayı yeniden yürütür. CLI zaman aşımı kullanılmaz. Bu oturumdaki anonim çağrı kotaya takıldı. Kullanıcının SSH terminalindeki CLI denemesi zaman aşımına uğradı.

```bash
# Run from the repository root
export PATH="$PWD/.qa/ubuntu/node-v24.24.0-linux-x64/bin:$PATH"
node program/betanet/diagnose-init.mjs
node program/betanet/debug-init.mjs 180
```

[Bağımsız iz betiği](../program/betanet/debug-init.mjs) mevcut `THRU_API_KEY` ortam değişkenini gerektirir. Anahtarı parametreye veya dosyaya koymayın. SDK isteğinin varsayılan zaman aşımı 180 saniyedir, 1–900 saniye seçilebilir. Sunucunun veya ağ geçidinin kendi sınırı daha kısa olabilir. Tam bellek dökümü ve hesap verisi istenmez. Betik kimlik bilgilerini, başlıkları ve ham RPC hatalarını yazdırmaz.

Dönen iz `program/build/betanet/init-debug-*/initialize.trace` altında yalnızca kullanıcı tarafından okunabilen yeni bir dosyada saklanır. Ayrıştırıcı, ELF'teki ecall ile dal arasındaki komutları ve dalda `a0(10)` değerini arar. Eşleşme yoksa alt kod üretmez. `-33` görülürse geçersiz kanıt slotu doğrulanır. `-23` kanıt doğrulama hatası, `-22` bellek adresi veya `-16` türetilmiş adres hatası görülürse ilgili dal ayrıca incelenmelidir. Yalnızca durma anındaki yazmaçlar yeterli değildir.

## Uygulanan düzeltme

İstemci, ilk önizlemede kalıcı hex üretmeyi bıraktı. [Plan](../program/betanet/plan.mjs) tek bir Bash komutunu inceleme için yazdırır. Gelecekte elle çalıştırıldığında [init-data](../program/betanet/integration.mjs) kurulum ve hesap durumunu tekrar kontrol edip en son kanıtı alır. RPC slotu ile başlığın slotu aynı olmalı. İstemci ileri tarihli veya son yerel yürütme yüksekliğinden 32 slottan fazla geri kalmış kanıtı reddeder. Bu 32 slot proje güvenlik payıdır. Komut veri üretemezse CLI çağrılmaz. İmzalama sonrasında ağ gecikmesi yine mümkündür.

İlk aşamada program veya ABI yükseltmesi önerilmiyor. [Sonuç denetimi](../program/betanet/integration.mjs) de doğrudan C revert için genel `-4` değerini ve uygulama kodunu ayrı okur. Olumsuz denemeler canlı olarak sınanmadı. Yeni işlem gönderilmedi. Eski hex tekrar kullanılmamalı.

```bash
node --test program/betanet/*.test.mjs
```

On çevrimdışı test ve dört yerel C adaptör testi geçti. İz ayrıştırıcısındaki örnek `-33` sentetiktir. Canlı tarihsel denetim ve taze kanıt üretimi geçti. Gerçek kimlikli iz ve yeni Initialize sonucu henüz yok.
