# Thru Trace · Faz 2B · Çalışma zamanı doğrulaması

[Faz 2C canlı ön kontrolü](betanet-deployment.md) sıfır ve pozitif ücretli başarılı işlem örneklerini, seçilen seed değerini ve güncel adım sırasını içerir. Aşağıdaki maliyet tahmini sıfır ücret varsayımına bağlıdır.

**23 Aralık 2026 UTC · Ubuntu 24.04.5 x86-64 · Thru 0.5.7**

**Gerçek ThruVM çalıştırma sayısı sıfır.** İncelenen resmî sürümde yerel bir ThruVM çalıştırıcısı bulunamadı. [Resmî geliştirme süreci, aşama 5](https://thru.org/docs/program-development/program-development-lifecycle/) yerel ağ desteği olmadığını ve canlı bir geliştirme ağı kullanılmasını söylüyor. Erişilebilir bir geliştirici ağı da uygundur. Betanet tek seçenek değildir. Bu program için doğrulanmış bir dağıtım adresi yok. Çalışma dağıtım öncesinde durdu.

## Hangi araç ne yapıyor?

İnceleme tarihinde [v0.5.7](https://github.com/Unto-Labs/thru/releases/tag/v0.5.7) ve [ana dal](https://github.com/Unto-Labs/thru/tree/e06bf2659c48983da0d425bc014c13ee936ca72c) aynı kaynağı gösteriyordu. [Unto Labs](https://github.com/Unto-Labs) herkese açık depoları, sürüm dosyaları, kurulu SDK ve CLI incelendi.

| Kaynak | Bulgular |
| --- | --- |
| [C SDK](https://github.com/Unto-Labs/thru/tree/v0.5.7/sdks/c) | Derleme kuralları, başlangıç kodu ve sistem çağrıları var. Projede ve SDK'da `unit-test` ve `run-unit-test` çalıştırılacak test bulmadı. |
| [LiteVM örneği](https://github.com/Unto-Labs/thru/blob/v0.5.7/web/packages/programs/src/perp/sdk/litevm-fixture.test.ts) | Resmî kaynakta LiteVM kullanımına kanıt var. TypeScript testi başka bir program için C test verisi hazırlıyor. Yorumlarda anılan `test_cross.c` ve LiteVM çalıştırıcısı bu kaynak ağacında ve sürüm paketlerinde yok. |
| [CLI uçtan uca testi](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/tests/thru_cli_e2e.sh) | Önceden çalışan düğüm, RPC ve bazı senaryolarda imzalama gerektiriyor. Yerel adres varsayılanı bir düğüm başlatmıyor. Betik çalıştırılmadı. |
| CLI `0.5.7+e06bf265` | `dev` araç zinciri, SDK ve proje hazırlıyor. `validator` zincirdeki doğrulayıcı programını yönetiyor. `txn execute` işlemi imzalayıp gönderiyor. Yardım çıktılarında yerel .bin çalıştırma seçeneği yok. |
| [DebugService](https://github.com/Unto-Labs/thru/blob/v0.5.7/proto/thru/services/v1/debug_service.proto), [CommandService](https://github.com/Unto-Labs/thru/blob/v0.5.7/proto/thru/services/v1/command_service.proto) | `DebugReExecute` mevcut işlem imzası gerektiriyor. Yerel program veya başlangıç hesapları verilemiyor. CommandService işlemleri ağa gönderiyor. `thru txn debug` onaylanmış işlem, `thru debug resolve` iz ve eşleşen ELF bekliyor. [thru-replay](https://thru.org/docs/program-development/debugging/) de önceki bir işlemi kullanıyor. |
| GNU SIM ve QEMU | Genel RISC-V araçları. Thru hesap bağlamı, sistem çağrıları, kanıt doğrulaması veya işlem geri alma garantisi sağlamıyorlar. |

## Desteklenmeyen komut

Hata, `build/test-engine-rv.elf` dosyasının standart başlangıç kodunda, `main` öncesinde oluştu. GNU SIM 17.1, `0x10fa4` adresindeki `0xc119` kodlu `c.beqz a0` için `UNHANDLED EXTENSION: 2` ve durum 4 döndürdü. Sonraki `csrrw` komutuna ulaşmadı.

[Küçük tekrar testi](../program/tests/sim-branch.S) libc ve SDK kullanmıyor. Aynı koşulun 32 bit `beq` biçimiyle çıkış 0, 16 bit `c.beqz` biçimiyle aynı hata ve çıkış 4 alındı. Bu bulgu GNU SIM'in bu komutu işleyemediğini gösteriyor. [ThruVM komut kümesi](https://thru.org/docs/spec/vm/instruction-set/) sıkıştırılmış dallanmaları destekliyor. SDK hedef bayrakları korundu.

Ubuntu'da aynı deneyi proje kökünden başlatabilirsiniz.

```bash
source .qa/ubuntu/env.sh
cd program
rv="$RISCV_TOOLCHAIN_ROOT/bin/riscv64-unknown-elf"
for arch in rv64im rv64imc; do
  "$rv-gcc" -nostdlib -Wl,--no-relax -march="$arch" -mabi=lp64 tests/sim-branch.S -o "build/$arch.elf"
  "$rv-objdump" -d -M no-aliases "build/$arch.elf"
  "$rv-run" --trace-insn "build/$arch.elf" && echo "status=0" || echo "status=$?"
done
```

## Dağıtım öncesi sonuçlar

| Dosya | Bayt | SHA-256 |
| --- | ---: | --- |
| `program/build/thruvm/bin/thru_trace_c.bin` | 5.384 | `723b9159f3a5a9c0a07bce4674adaf1d1a5bfba6f5fca06383a737f809886cf1` |
| [trace.abi.yaml](../program/trace.abi.yaml) | 7.219 | `9c329d3526cb4e28a055fd80b31db2b4d8b62fcffaa3f6ab4ca93af43228559e` |

- [Statik denetim](../program/tests/check-binary.mjs) ELF64 little-endian RISC-V girişini, [CLI boyut ve sürüm koşullarını](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program.rs), sekiz sıfır baytlık son alanı ve ELF'ten çıkarılan ikilinin eşleşmesini doğruladı. [SDK başlangıcı](https://github.com/Unto-Labs/thru/blob/v0.5.7/sdks/c/thru-sdk/c/entrypoint.S) `_start=0x3000000` konumunda. İşlem sürümü 1 kontrolü ve yığın kurulumu sonrasında `0x3000054` konumundaki `jal`, `start=0x3000060` adresine gidiyor.
- CLI dokuz ABI tipini analiz etti. `abi prep-for-publish` yerel çıktısı üretildi, yayınlanmadı. ABI yerel içe aktarım içermediği için plan özgün YAML'ı esas alıyor. CLI `abi reflect`, Add için indeks 2 ve 18.446.744.073.709.551.615 operandını doğru okudu.
- [Dört çevrimdışı test](../program/tests/adapter.test.mjs) geçti. CLI'nin ürettiği TypeScript beş komutu kodladı. Ubuntu GCC, gerçek [program.c](../program/trace/program.c) dosyasını SDK başlıkları ve [test işlevleri](../program/tests/adapter.c) ile bağladı. Her çağrı ayrı bir süreçte önceki hesap baytlarını aldı. Bellekteki 58 baytlık hesap, 37 baytlık olay ve 25 baytlık WASM durumu eşleşti. Hesap kodu, yetkili adresi, sayaç ve olay alanları kontrol edildi.
- Test ortamı adresi JS SDK'dan alıyor, hesap sahipliğini ve sistem çağrısı sonuçlarını kendisi sağlıyor. 104 baytlık yapay kanıt yalnızca biçimi sınar. SDK'da 0 numaralı ödeyen yetkili kabul ediliyor. Adaptör ayrıca türetilen adresi ve saklı yetkiyi karşılaştırıyor. İmza kontrolü ve zincir kalıcılığı sınanmadı.
- Taşma, alt sınır, sayaç tükenmesi, yeniden başlatma, yanlış hesap, sahiplik, yetki, salt okunur hesap, iç çağrı ve bozuk kanıt biçimi reddedildi. Sistem çağrısı hatalarında 15–18 kodları gözlendi. Olay hatasında bellek değeri 9'dan 10'a yazıldıktan sonra `revert(18)` istendi. Test işlevi yazıyı geri almıyor. **VM geri alması açık testtir.**
- Regresyonlar geçti. Yerel C ve WASI ayrı ayrı 142 kontrol, bağımsız WASM 220 çağrı, ABI 3 test, web 8 test. TypeScript ve Vite derlemesi başarılı. Node WASI deneysel özellik ve Vite büyük paket uyarıları sürüyor.

Ortamı yükledikten sonra `program/` dizininde şu kontrolleri çalıştırabilirsiniz.

```bash
make -f GNUmakefile all check-binary
make -f adapter.mk adapter
make -f host.mk test abi wasm wasi
```

## Yetki verilirse uygulanacak dağıtım planı

**Bu bölüm uygulanmadı.** İlk imzadan önce ağ, bütçe ve işlem kapsamı için ayrı onay gerekir. Aşağıdaki hesaplar ve adresler gereksinimdir. Hiçbiri bu çalışmada oluşturulmadı.

1. **Ağı sabitleyin.** Öncelik erişime açık yetkili bir geliştirme ağıdır. Betanet seçilirse `https://rpc.betanet.thru.org` için ağ adı, zincir kimliği, güncel sürüm, slot ilerlemesi, yönetici programları ve ücret politikasını doğrulayın. Üretim ağına otomatik geçiş yapmayın.
2. **Yetkileri ayırın.** Mevcut, yetkili ve yeterli bakiyeli bir dağıtım ödeyeni gerekir. 0.5.7 sürümünde program yetkilisi bu ödeyenle eşleşir. Test için ayrı A ve B ödeyenleri planlayın. A verinin sahibidir, B yetkisiz erişimi sınar. Her ödeyen için tek kalıcı durum hesabı vardır. Yeni bir başlangıç için yeni bir test kimliği veya program gerekir. Özel anahtarları projeye veya rapora koymayın.
3. **Dosyaları ve adresleri doğrulayın.** Tablodaki özetleri tekrar karşılaştırın. Benzersiz program seed değerini seçip yükseltmeler için saklayın. Program, yönetici meta hesabı, resmî ABI ve geçici yükleme adreslerini kontrol edin. Çakışma, farklı yetki veya yarım yükleme varsa durun. Program kalıcı olmalı. [Geçici program kalıcı hesap oluşturamaz](https://thru.org/docs/spec/vm/syscalls/account_create/).
4. **Yüklemeyi planlayın.** Onay sonrasında [CLI'nin program ve ABI'yi birlikte kuran yolu](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/program_abi.rs) kullanılacak. `program create` girdileri seçilen seed, .bin ve `--abi trace.abi.yaml` olur. ELF yalnızca hata ayıklama içindir. İkili ve YAML ayrı tamponlara yazılır. Taze oluşturma kanıtları alınıp iki yönetici tek işlemde çağrılır. Bu yönetim çağrısı kullanıcı komutlarından ayrıdır. Trace çağrıları doğrudan yapılmalıdır.
5. **Kurulumu doğrulayın.** Tamamlanan işlemlerin imzasını, slotunu, nihai durumunu ve maliyetlerini kaydedin. Program adresini, çalıştırılabilir bayrağını, yetkiyi, ikili içeriğini ve resmî ABI sürümü ile içerik özetini tekrar okuyun. Her iki geçici tamponun temizlendiğini kontrol edin. Uyuşmazlık varsa test göndermeyin.
6. **Durum hesabını hazırlayın.** A'nın 32 açık adres baytını seed, program adresini sahip, geçicilik baytını 0 kullanarak SDK ile adresi türetin. Hesabın bulunmadığını doğrulayın. Güncel oluşturma kanıtını işlemden hemen önce alın. Tek ilave yazılabilir hesapla sıra A=0, program=1, durum=2 olur. Initialize verisi `01 | 0200 | u64le(9) | u32le(kanıt boyu) | kanıt`. [Diğer komutlar](state-engine.md#instructions) için kanıt eklemeyin. SDK'nın kaynak limitlerini değerlendirin, sıfır varsayılanların yeterli olduğunu varsaymayın.
7. **Sırayla çalıştırın.** Her adım için önceki kesinleşmiş durumu okuyun, tek işlem gönderin, nihai sonucu bekleyin, hesabı yeniden okuyun. Başarısızlık veya zaman aşımında yeniden göndermeden önce imza, nonce, hesap ve tampon durumunu inceleyin. Başarılı kurulumu tampon temizliği hatası yüzünden tekrarlamayın. Temizleme, duraklatma, yükseltme ve silme ayrıca yetki ve bütçe gerektirir. Önceki kesinleşmiş işlemler bir sonraki işlemin geri alınmasıyla silinmez.

### Beklenen işlem sayısı ve ücret

Temiz kurulum, 30.720 baytlık varsayılan parça boyutu, özgün ABI ve yeniden denemesiz akış varsayıldı. [Yükleyici kodu](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/cli/crates/thru-core/src/commands/uploader.rs) her dosya için tampon oluşturma, bir parça yazma ve sonlandırma yapıyor.

| Aşama | Planlanan işlem |
| --- | ---: |
| İkili ve ABI yükleme | 2 × 3 = 6 |
| İki yöneticinin birlikte kurulumu | 1 |
| İki tamponun temizliği | 2 |
| Dağıtım toplamı | 9 |
| Aşağıdaki başarılı sekiz çağrı ile toplam | 17 |

[Ücret belgesi](https://thru.org/docs/cli-reference/abi-commands/) ve 0.5.7 CLI kaynaklarındaki sıfır ücret alanlarına göre, ağ bu koşulları koruyorsa **17 işlem için beklenen başlık ücreti toplamı 0 THRU**. Bu bir ağ fiyat teklifi değildir. Negatif testler, tekrarlar ve ek temizlik işlem sayısını artırır. Sabit ücret `f` olursa temel tahmin `17 × f` olur. Bakiye şartı, kaynak fiyatı, RPC hizmeti ve diğer ekonomik etkiler canlı doğrulanmadı. Koşullar değişirse yeni bütçe onayı olmadan durun.

[Birleşik yönetim işlemi](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/thru-base/src/program_abi.rs) 500.000.000 hesaplama ve 10.000 bellek birimi talep ediyor. [Sayfa hesabı](https://github.com/Unto-Labs/thru/blob/v0.5.7/rpc/thru-base/src/txn_tools.rs) ile yeni program ve ABI için 6 durum birimi bekleniyor. Program ve meta hesabı 3, ABI ve meta hesabı 3 birimdir. 9.884 baytlık yeniden biçimlendirilmiş ABI seçilirse toplam 7 olur. Bunlar istek limitleridir. Gerçek tüketim ölçülmedi.

## Gerçek VM için kabul ölçütleri

Aşağıdaki değerler **beklenen** sonuçlardır. Her başarılı satırda başlangıç 9, olay sayısı 1 olmalıdır.

| Komut | Değer | Sayaç |
| --- | ---: | ---: |
| Initialize(9) | 9 | 0 |
| Add(1) | 10 | 1 |
| Multiply(20) | 200 | 2 |
| Subtract(29) | 171 | 3 |
| Reset | 9 | 4 |
| Add(3) | 12 | 5 |
| Multiply(5) | 60 | 6 |
| Add(17) | 77 | 7 |

- **WASM karşılaştırması.** Önceki hesabın 33–57 baytlarını veya ilk çağrıda 25 sıfır baytını `trace_step` girdisi yapın. U64 değerlerini BigInt olarak tutun. Reset operandı sıfırdır. Başarıda VM ve program hata alanlarını ayrı kontrol edin. Hesap sahibi, 58 bayt uzunluk, ayıraç ve A'nın adresini doğrulayın. Hesap sonundaki 25 bayt ve 37 baytlık olayın 12–36 aralığı WASM çıktısıyla birebir eşleşmelidir. Olayda yayımlayan programı, çağrı numarasını, türü, indeksi, komutu ve operandı doğrulayın. Ardışık çağrılarda her hesabı zincirden yeniden okuyun.
- **Yetki.** B'nin A hesabını değiştirme girişiminde 13, salt okunur hesapta 11, geçersiz indekste 10, iç çağrıda 19 ve ikinci Initialize çağrısında 5 kodunu bekleyin. Sahte sahip veya değiştirilmiş yetki gibi zincirde kurulamayan durumlar ayrı kontrollü ortam gerektirir. İşlem programa ulaşmadan reddedilirse bunu bir program hata kodu olarak saymayın.
- **Sınırlar.** Değer 77 iken `Add(MAX−77)` ile u64 üst sınırına çıkın. Add(1) ve Multiply(2) için 3 bekleyin. Multiply(0) sonrası Subtract(1) için 4 bekleyin. Reset ile 9'a dönün. Her reddedilen işlemden sonra durum ve sayaç değişmemeli. Sayaç tükenmesi için zincire çok sayıda işlem göndermeyin.
- **Kanıt ve geri alma.** Yeni, kullanılmamış durum adresinde bozuk biçim için 14, geçersiz içerik için oluşturma hatası veya VM reddi bekleyin. Adres boş kalmalı. Yazma sonrası geri alma için kontrollü ağda olay belleğini sınırlayan bir deneme planlayın. [Olay çağrısında](https://thru.org/docs/spec/vm/syscalls/emit_event/) hataya gerçekten yazma sonrasında ulaşıldığını iz ile kanıtlayın. Doğrulanamıyorsa açık bırakın. Kalıcı hesap ve kesinleşmiş olayları işlem öncesiyle karşılaştırın. [Ödeyenin nonce ve ücreti](https://thru.org/docs/spec/runtime/transaction-execution/) başarısızlıkta bile korunabilir.
- **Kanıt kaydı.** Ağ ve zincir kimliği, program ve ABI özetleri, slot, işlem imzası, talimat, hesap sırası, önceki/sonraki hesap baytları, olaylar, VM hatası, program sonucu, kullanıcı hatası, ücret ve kaynak tüketimi kaydedilmelidir. Aynı slottaki başka yazıları ayırt etmek için işlem izine ihtiyaç olabilir. [DebugReExecute ağırlığı 50](https://thru.org/docs/api-ref/rate-limits/) anonim sınırı aşar. Yetkili erişim yoksa iz gerektiren iddiaları doğrulanmamış bırakın.
