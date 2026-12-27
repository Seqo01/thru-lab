# Thru Trace · Faz 2C · Betanet dağıtım hazırlığı

> **Geçmiş kayıt.** Dağıtım daha sonra tamamlandı. Bu sayfadaki oluşturma ve dağıtım adımlarını tekrarlamayın. [Faz 2D test kılavuzu](live-integration.md) ve [güncel sonuçlar](betanet-results.md) kullanılmalıdır.

**23 Aralık 2026 UTC · Ubuntu 24.04.5 · Dağıtım yapılmadı.** Ağdan yalnızca herkese açık veriler okundu. Sorgular boş bir HOME ile kimlik bilgisi taşımayan ortamda yapıldı. Cüzdan, anahtar, oturum, imza, musluk talebi ve işlem gönderimi yok. Aşağıdaki hedefler ayrılmadı. Dağıtım öncesinde tekrar kontrol edilmeli.

## Canlı ön kontrol

| Kontrol | Gözlem |
| --- | --- |
| Ağ | [Resmî Betanet RPC](https://thru.org/docs/api-ref/thru-mcp/overview/) `https://rpc.betanet.thru.org`. TLS doğrulaması açık. `GetChainInfo.chainId = 2`. |
| İlerleme | 17:59:40 UTC'de başlayan kontrolde CLI ve SDK kesinleşmiş slotu sırasıyla 12.464.716 ve 12.464.723 okudu. |
| Sürüm | CLI `0.5.7+e06bf265`, `@thru/sdk` ve `@thru/programs` 0.5.7. Her iki istemci aynı düğüm sürümünü bildirdi. RPC `sha-7da6812`, düğüm `0.0.0-local+7da6812f.dirty`, kaynak kimliği `7da6812f569e5db554008bd8c2c7171c5cb0dfd2`. |
| Zincir kimliği | Bazı yanıtlarda çözümlenmiş `header.chainId` alanı 0. İşlem gövdesinin 44–45. baytları ve SDK `Transaction.fromProto` sonucu 2. Betik ikisini de `GetChainInfo` ile karşılaştırıyor. |
| Ağdaki programlar | Public Manager 7.544, ABI Manager 12.928, Uploader 5.640, Multicall 702 bayt. Dördünün de program bayrağı açık. Silinmiş, geçici veya sıkıştırılmış görünmüyorlar. |
| Dağıtım hedefleri | Resmî `inspectProgramDeployment` program ile ABI için `missing` döndürdü. İki meta hesabı ve dört geçici yükleme hesabı da yok. Program adresinin oluşturma kanıtı sorgusu 12.464.776. slotta 104 bayt döndürdü. Tür ve uzunluk doğrulandı. Bu kanıt saklanmamalı veya ileride kullanılmamalı. |
| Ücret | 12.464.761–12.464.790 arasındaki 32 başarılı işlemde 29 kez 0 ve 3 kez 1 ham birim görüldü. Önceki örnekte 2 de görüldü. İşlem ücreti başlıkta ve ham baytlarda karşılaştırıldı. Belirli bir dağıtımın kabulü veya bakiye yeterliliği doğrulanmadı. |
| Musluk | [Thru Developers Faucet](https://dev.thru.org/faucet) anonim GET isteğini HTTP 307 ile giriş sayfasına yönlendirdi. Ödeme kapasitesi, kullanıcı kotası ve para aktarımı denenmedi. |

Bu sonuçlar okuma, adres türetme, ABI ve ikili biçimiyle ilgili uyumluluğu gösteriyor. Yüklü sürümün imzaladığı işlemlerin kabulü, canlı program çalıştırması ve hesaba özel izinler açık testlerdir. [Anonim RPC sınırı](https://thru.org/docs/api-ref/rate-limits/) IP başına saniyede 10 ağırlık birimidir. Bir liste çağrısı 10 birimi tüketir. Bir önizlemede hız sınırı görüldü. Betik yalnızca ücret örneklemesi için sunucunun bekleme süresine uyarak en fazla bir kez yeniden dener.

## Tek program seed değeri

[Ağ ayarlarında](../program/betanet/network.mjs) seçilen **`trace-phase2c-betanet-v1`** herkese açık program tanımlayıcısıdır. Kurtarma ifadesiyle ilişkisi yoktur. CLI ve SDK kalıcı program için aynı adresi türetti. [CLI 0.5.7 birleşik kurulumunda](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program_abi.rs) tek seed ile program türetilir. [Resmî ABI adresleri](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/programs/src/abi-manager/derivation.ts) program adresine bağlanır. İkinci bir ABI seed girdisi veya ayrı `abi account create` komutu yoktur.

| Hedef | Adres |
| --- | --- |
| Program | `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V` |
| Program meta | `taut-VdOdo0h0Hl0ziJUsA0iEVYb7Zj7WnigcJ5I8U7RAl` |
| ABI | `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5` |
| ABI meta | `tagT1ElQ4zPJlkqJfswKvju8w6uNqLMPsXbBM_S-NtSiJv` |

Hedefler herkese açık olduğundan başka bir kullanıcı önce oluşturabilir. Çakışmada durun. Otomatik yükseltme, silme veya başkasının tamponunu temizleme yapmayın. Yeni seed seçilirse adresleri, sabit test beklentilerini ve planı birlikte yenileyin.

## İzinler ve maliyet

- [Public Manager](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/programs/src/manager/selection.ts) normal kullanıcı programları içindir. Core yöneticisi ayrı yönetişim gerektirir. İncelenen Public yolunda önceden bir doğrulayıcı rolü veya özel bir dağıtım listesi şartı bulunmadı. RPC okuma erişimi yazma iznini kanıtlamaz.
- [Programı oluşturan ödeyen aynı zamanda yetkilidir](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program.rs). Program kalıcı olmalıdır. Geçici program kalıcı Trace hesabı oluşturamaz. Programı veya ABI'yi değiştirilemez hale getirmeyin. Yönetim işlemi Multicall kullanır. Uygulamanın sekiz test çağrısı doğrudan yapılır.
- [Ücret modeli](https://thru.org/docs/core-concepts/programs/) sıfır teklife izin veriyor. CLI 0.5.7 [yükleme](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/uploader.rs) ve birleşik yönetim adımlarında 0 öneriyor. Test önizlemesi de `--fee 0` kullanır. Bu koşullarda 17 adımın toplam teklif edilen ücreti **0 ham THRU birimi**. Tüm ağ için değişmez alt sınır, zorunlu pozitif bakiye veya garantili dahil edilme süresi saptanmadı. Ücret politikası değişirse durun ve bütçeyi yeniden değerlendirin.
- Yönetim işleminin kaynak talepleri 500.000.000 hesaplama, 10.000 bellek ve bu dosyalarla 6 durum birimidir. Test komutları için ilk deneme bütçesi olarak 1.000.000 hesaplama, 64 bellek ve 1 durum birimi seçildi. Bunlar ölçülmüş tüketim veya parasal bedel değildir. [Faz 2B hesapları](runtime-validation.md) ve [kaynak tanımları](https://thru.org/docs/spec/runtime/resources/) esas alındı.

## Şimdi çalıştırılabilen kontroller

Ubuntu'da proje kökünden çalıştırın. Kurulu yerel araçlar ve kilit dosyasındaki geliştirme bağımlılıkları gerekir. [Kurulum ayrıntıları](development-environment.md) ve [derleme](ubuntu-handoff.md) önceki adımlarda kayıtlıdır.

```bash
# Run from the repository root
export PATH="$PWD/.qa/ubuntu/node-v24.24.0-linux-x64/bin:$PWD/.qa/ubuntu/bin:$PATH"
node --test program/betanet/offline.test.mjs
node program/betanet/preflight.mjs offline
node program/betanet/deploy.mjs
```

[Dağıtım betiği](../program/betanet/deploy.mjs) canlı [ön kontrolü](../program/betanet/preflight.mjs) çalıştırır ve yalnızca elle incelenecek **tek bir komut** yazdırır. Çıktıyı kabuğa yönlendirmeyin. İmzalamaz ve göndermez. Ön kontrol, CLI'yi geçici boş bir kullanıcı dizininde başlatır. Beklenen ikili ve özgün YAML özetleri [Faz 2B kaydında](runtime-validation.md) ve betikte sabittir. Dosyalar değişirse önce farkı inceleyin.

## Daha sonra elle yapılacak işlemler

**Bu adımlar mevcut salt okunur çalışmanın dışındadır.** Yeni bir yetkilendirmeden sonra uygulanmalıdır. Özel anahtar, kurtarma ifadesi veya API anahtarını sohbete ya da proje dosyalarına koymayın.

1. [Resmî DevKit](https://thru.org/docs/program-development/setting-up-thru-devkit/) ve [anahtar yönetimi](https://thru.org/docs/cli-reference/keys-commands/) uyarınca yalnızca test için ayrılmış güvenli bir Ubuntu kullanıcı ortamı kullanın. Dağıtım yetkilisi için `thru keys generate trace-deploy --store file`, test ödeyeni için `thru keys generate trace-a --store file` işlemlerini kendiniz yapın. Mevcut takma adların üzerine yazmayın. `thru keys list` ile açık adresleri eşleştirin. Dağıtım yetkilisinin yedeğini güvenli saklayın.
2. Temiz CLI kurulumunda `--network betanet` profili bulunmadı. Betikler doğrudan doğrulanmış URL'yi kullanır. [Hesap oluşturma](https://thru.org/docs/cli-reference/account-commands/) için `thru --url https://rpc.betanet.thru.org account create trace-deploy` ve ardından aynı komutu `trace-a` için çalıştırın. Her biri imzalı bir zincir işlemidir. CLI'nin kendi kendini ödeyen oluşturma yolu kanıt ve sıfır ücret kullanır. Hata halinde önce eksik hesap, ücret ve kanıt nedenlerini ayırın. Sponsorlu `create-eoa` ayrıca mevcut ödeyen ve iki yetkilendirme gerektirir.
3. Hesapların gerçekten var olduğunu doğrulayın. [Musluk](https://thru.org/docs/cli-reference/faucet-commands/) yeni hesap oluşturmaz. Gerekiyorsa tarayıcıda [Developers Faucet](https://dev.thru.org/faucet) üzerinden GitHub/X hesabınızla giriş yapın. Betanet ve **THRU** seçin. İlgili açık EOA adresini ve miktarı gözden geçirin. [THRUSD işlem ücretlerini ödemez](https://thru.org/docs/wallet/deposits-and-funding/). İstek başına 1–10.000 ham birim, Developers hesabı başına kayan 60 saniyede 5 kabul edilen deneme sınırı vardır. 10.000 bir üst sınırdır. Gerekli asgari fon olduğu varsayılmamalıdır. Bakiyeyi `thru --url https://rpc.betanet.thru.org getbalance trace-deploy` ve `trace-a` için doğrulayın.
4. Dağıtım önizlemesini tazeleyin. Hedefleri, ücret teklifini, dosya özetlerini ve `trace-deploy` açık adresini karşılaştırın. Ayrı dağıtım onayından sonra yalnızca doğrulanmış komutu proje kökünde elle çalıştırın. CLI yükleme ve kurulum adımlarını kendi yönetir. Zaman aşımında komutu körlemesine tekrar etmeyin.
5. Dağıtım kesinleşince `node program/betanet/preflight.mjs installed` ile sahiplik, adres bağı, program ve ABI baytları ile geçici hesapları kontrol edin. Gösterilen `authorityAddress` değerinin dağıtım ödeyenine ait olduğunu elle doğrulayın. Yükleme temizliği sorunu varsa önce kurulum imzasını ve her iki tampon çiftini inceleyin.

## İşlem sırası

Temiz yükleme ve 30.720 baytlık varsayılan parçalar için aşağıdaki sıra beklenir. EOA oluşturma, musluk talepleri, olumsuz senaryolar ve yeniden denemeler bu 17 adımın dışındadır. İki yeni EOA kullanılırsa toplam en az 19 zincir işlemi planlanır.

| No | İşlem | Beklenen sonuç |
| ---: | --- | --- |
| 1 | Program yükleme hesaplarını oluştur | Program tamponu ve meta hesabı açık |
| 2 | Program parçasını yaz | 5.384 bayt |
| 3 | Program yüklemesini tamamla | Tampon özeti ikili ile aynı |
| 4 | ABI yükleme hesaplarını oluştur | Ayrı tampon ve meta hesabı açık |
| 5 | Özgün ABI parçasını yaz | 7.219 bayt |
| 6 | ABI yüklemesini tamamla | Tampon özeti YAML ile aynı |
| 7 | Public Manager ve ABI Manager çağrılarını birlikte yürüt | Tek işlemde kalıcı program ve bağlı resmî ABI |
| 8 | Program yükleme hesaplarını kapat | İlk tampon çifti yok |
| 9 | ABI yükleme hesaplarını kapat | İkinci tampon çifti yok |
| 10 | Test 1 · Initialize(9) | Değer 9, sayaç 0 |
| 11 | Test 2 · Add(1) | Değer 10, sayaç 1 |
| 12 | Test 3 · Multiply(20) | Değer 200, sayaç 2 |
| 13 | Test 4 · Subtract(29) | Değer 171, sayaç 3 |
| 14 | Test 5 · Reset | Değer 9, sayaç 4 |
| 15 | Test 6 · Add(3) | Değer 12, sayaç 5 |
| 16 | Test 7 · Multiply(5) | Değer 60, sayaç 6 |
| 17 | Test 8 · Add(17) | Değer 77, sayaç 7 |

### Entegrasyon kontrolleri

[Entegrasyon betiği](../program/betanet/integration.mjs) yalnızca onaylanmış dağıtımdan sonra kullanılmalıdır. `A` değişkeni `trace-a` hesabının açık `ta…` adresini, `N` test numarasını (1–8), `SIG` o adımın herkese açık `ts…` işlem imzasını temsil eder.

```bash
node program/betanet/integration.mjs prepare "$N" "$A"
# Onaydan sonra gösterilen komutu elle çalıştırın ve kesinleşmesini bekleyin.
node program/betanet/integration.mjs verify "$N" "$A" "$SIG"
```

Her adımda önceki hesap ve WASM durumu uyuşmalı. Initialize için taze kanıt alınır. İmzalamadan önce gösterilen `trace-a` adresinin `A` ile eşleştiğini denetleyin. Her başarılı çağrıda tek olay, doğru program, hesap sırası, işlem baytları, 58 baytlık hesap, 37 baytlık olay ve 25 baytlık WASM durumu doğrulanır. Geçmiş hesap sürümünün slotu ve blok içi konumu ilgili işleme ait olmalıdır. Geçmiş verisi gecikirse yalnızca doğrulamayı tekrarlayın. Aynı slotta sonraki yazı önceki sürümü kapatırsa işlem izi gerekir. Başarısız doğrulamadan sonra sonraki işleme geçmeyin.

Ek yetki, aritmetik sınır ve yazma sonrası geri alma denemeleri [Faz 2B kabul ölçütlerinde](runtime-validation.md) ayrı planlandı. CLI, eski nonce hatasında otomatik yeniden imzalayabilir. Önceki başarısızlıklarda nonce değişimini ve gerçek işlem sonucunu denetleyin. Hata sonrası yeniden dağıtım, yükseltme veya temizleme ek onay gerektirir.
