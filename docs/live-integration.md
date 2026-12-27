# Faz 2D · ThruVM canlı entegrasyon testi

## Kalan yedi adım

[Initialize(9)](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet) 12.478.415 numaralı slotta kesinleşti. Hesap ve olay WASM ile eşleşti. Değer 9, sayaç 0. [Önceki başarısız deneme](initialize-failure.md) ayrı tutulur. Initialize veya dağıtım komutunu tekrarlamayın.

Aşağıdaki komut elle çalıştırıldığında [betik](../program/betanet/run-remaining.mjs) `trace-a` ile Betanet’te 2–8. adımları imzalar ve gönderir. Aynı anda ikinci bir kopya çalıştırmayın.

```bash
.qa/ubuntu/node-v24.24.0-linux-x64/bin/node program/betanet/run-remaining.mjs --send-2-to-8
```

- Başlangıçta kayıtlı Initialize imzası RPC’den doğrulanır. Her yeni adımda program, ABI, yetki, ödeyen ve mevcut hesap verileri denetlenir. Ücret teklifi 0 ham birimdir.
- CLI yalnızca imzalar. Betik imzalı baytları kontrol eder ve açık imzayı göndermeden önce diske yazar. Her yeni işlem için tek bir SendTransaction çağrısı yapılır. Otomatik yeniden imzalama ve gönderim yoktur.
- Her adımda kesinleşme ve tarihsel hesap verisi için yaklaşık 120 saniyeye kadar yalnızca okuma sorguları yapılır. Yanlış imza, gönderim hatası, VM hatası, olay veya durum uyuşmazlığında betik durur. Sonraki adım imzalanmaz.
- `program/build/betanet/` altında her adımın `.signature` dosyası, kesinleşmiş işlem ölçümleri `.metrics.json` ve doğrulanan sonuç `N.json` olarak tutulur. Bu dosyaları silmeyin. Kesintiden sonra aynı komutu elle başlatırsanız, mevcut imzalar yalnızca doğrulanır. Tümü başarılıysa betik sıradaki gönderilmemiş adıma geçer. Başarısız veya belirsiz kayıtta durur.
- Hedef değer 77 ve sayaç 7 doğrulandıktan sonra [sonuç raporu](betanet-results.md) ile tarayıcı karşılaştırması yeniden üretilir. Rapor başarılı sekiz adımın ve son yedi adımın toplamlarını ayrı gösterir. Ek olumsuz senaryolar çalıştırılmaz.

[Sonuç raporu](betanet-results.md) her çalıştırmada doğrulanmış imzalardan yeniden oluşturulur. [Faz 2C](betanet-deployment.md) geçmiş hazırlık kaydıdır. Dağıtım tamamlandı. Programı veya ABI’yi yeniden yüklemeyin.

## Başlangıç durumu

23 Aralık 2026 UTC tarihinde Betanet zinciri 2 üzerinde program ve ABI baytları, sürüm 0, revizyon 0 ve `trace-deploy` yetkisi doğrulandı. `trace-a` 10.000 ham birimli aktif bir EOA idi. Türetilmiş kalıcı durum hesabı henüz yoktu. İlk önizleme güncel oluşturma kanıtı aldı. Bu aşamada işlem imzalanmadı veya gönderilmedi. Dağıtım makbuzu bir Trace çağrısının yürütüldüğünü kanıtlamaz.

- RPC `https://rpc.betanet.thru.org`
- Program `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V`
- Resmî ABI `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5`
- Tek test ödeyeni `trace-a` → `tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud`
- Kalıcı durum hesabı → `tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7`

Kurulu araçlar Node 24.24.0, Thru CLI 0.5.7+e06bf265, SDK ve programs 0.5.7. Projedeki kilitli bağımlılıklar ile [Ubuntu derleme çıktıları](ubuntu-handoff.md) gereklidir. [Ağ modülü](../program/betanet/network.mjs) sadece resmî RPC için varsa `THRU_API_KEY` ortam değişkenini SDK’ye geçirir. Bu oturumda tanımlı değildi. Anahtarı ekrana, komut satırına, tarayıcıya veya dosyaya koymayın. [Thru API erişimi ve kotalar](https://thru.org/docs/api-ref/rate-limits/).

## Çevrimdışı testler ve salt okunur kontroller

```bash
# Run from the repository root
export PATH="$PWD/.qa/ubuntu/node-v24.24.0-linux-x64/bin:$PWD/.qa/ubuntu/bin:$PATH"
node --test program/betanet/*.test.mjs
node program/betanet/preflight.mjs installed
```

Aşağıdaki tablo planlanan değerleri gösterir. Gerçek sonuçlar [RPC raporunda](betanet-results.md) yer alır.

| N | Talimat | Beklenen değer/sayaç | Komutun talimat baytları, hex |
|---|---|---|---|
| 1 | Initialize(9) | 9/0 | `0102000900000000000000` + u32 LE uzunluk + güncel kanıt |
| 2 | Add(1) | 10/1 | `0202000100000000000000` |
| 3 | Multiply(20) | 200/2 | `0402001400000000000000` |
| 4 | Subtract(29) | 171/3 | `0302001d00000000000000` |
| 5 | Reset | 9/4 | `050200` |
| 6 | Add(3) | 12/5 | `0202000300000000000000` |
| 7 | Multiply(5) | 60/6 | `0402000500000000000000` |
| 8 | Add(17) | 77/7 | `0202001100000000000000` |

Zaman aşımı, RPC kotası, kesinleşme veya hesap geçmişi gecikmesinde gönderimi tekrarlamayın. İmza biliniyorsa yalnızca `node program/betanet/integration.mjs verify "$N" "$SIG"` komutunu tekrar çalıştırın. İmza bilinmiyorsa önce [Thru Scan](https://scan.thru.org/?network=betanet) üzerinden ödeyenin geçmişini ve durum hesabını kontrol edin. Beklenmeyen sonuçta durun. Başarı serisi tek seferliktir. İmzalarla doğrulama daha sonra yeniden çalıştırılabilir.

## Kanıtlar ve tarayıcı

```bash
node program/betanet/report.mjs
firefox "$PWD/program/build/betanet/browser.html"
```

- [Doğrulayıcı](../program/betanet/integration.mjs) kabul ettiği açık kayıtları `program/build/betanet/ADIM.json` altında tutar. Aynı adımda farklı kayıtla mevcut dosyayı ezmez. Derleme klasörü sürüm kontrolü dışındadır. Temizlemeden önce herkese açık imzaları saklayın. Yeniden oluşturmak için her adıma ilgili imzayla `verify` uygulayın.
- [Rapor betiği](../program/betanet/report.mjs) JSON dosyalarından yalnızca imzaları alır. RPC’den ham işlemi, sonucu ve geçmiş hesapları tekrar okur. Programı, ödeyeni, zinciri, hesap sırasını, komutu, sınırları, ücreti ve kesinleşmiş yüksekliği denetler. İlk hesabın eksik olduğunu ve her yazının ilgili slot ve blok ofsetinde gerçekleştiğini kontrol eder. Ardışık durumlar ve slotlar bağlanır. Aynı slottaki başka yazılar veya eksik tarihsel veri varsa sonuç kesin kabul edilmez.
- Başarıda VM, yürütme sonucu ve kullanıcı hatası sıfır olmalı. Programın 58 baytlık hesabı, sahibi, sürümü, yetkili adresi ve 25 baytlık durumu doğrulanır. Tek olayın yayımlayıcısı, çağrı dizini 0, program dizini 1 ve 37 baytın tamamı karşılaştırılır. Olay kaydı komut, operand, başlangıç, değer ve sayaca çözümlenir. İşlem gövdesinden alınan ücret ile gerçek CU/MU/SU ayrı tutulur.
- [WASM modeli](../program/betanet/plan.mjs) zincirden okunan önceki 25 baytı, ilk işlemde ise sıfırları kullanır. Yerel HTML aynı WASM dosyasını tarayıcıda ağ bağlantısız çalıştırır. **Zincir** satırları son hesap ve olayla karşılaştırılır. **Çevrimdışı** satırlar planı kontrol eder. Firefox sayfasının sonucu otomatik olarak Markdown’a yazılmaz. Sayfayı her rapor üretiminden sonra yeniden açın.

## İsteğe bağlı olumsuz denemeler

Sekiz ana çağrı başarı bekler. Aşağıdaki her adım ayrı bir işlem ve ayrı onay gerektirir. Yalnızca 8. adım doğrulandıktan sonra, 77/7 durumunda, tek tek aynı önizleme, elle çalıştırma ve `verify` akışını kullanın. CLI hata döndürebilir. Hata çıktısındaki gerçek işlem imzası gerekir. Zincire dahil edilmemiş bir deneme geçerli kanıt sayılmaz.

```bash
N=auth && node program/betanet/integration.mjs prepare "$N"
N=readonly && node program/betanet/integration.mjs prepare "$N"
N=add-max && node program/betanet/integration.mjs prepare "$N"
N=mul-max && node program/betanet/integration.mjs prepare "$N"
N=sub-zero && node program/betanet/integration.mjs prepare "$N"
```

- `auth` için `trace-a`, dağıtım yetkilisinin açık adresinden türetilen **boş** Trace adresine Add(1) ister. Ödeyen değişmez. Bu durum PDA yetki kontrolünde 13 bekler. Hedefin önce ve sonra boş olduğu da kontrol edilir. Başka bir kullanıcının mevcut hesabını değiştirmeye yönelik bir test yapılmaz.
- `readonly` salt okunur durum hesabında 11 bekler. İki yetki kontrolü C adaptöründedir ve WASM aritmetiğinin dışında tutulur.
- `add-max` ve `mul-max` değeri 77 iken ilk taşma operandlarını sınar ve 3 bekler. `sub-zero` 78 çıkarır ve 4 bekler. Böylece başarılı bir ek yazıyla ana dizinin son durumu değiştirilmez. Tam 0, tam u64 üst sınırı ve sayaç tükenmesi çevrimdışı sınanır.
- Doğrudan C çağrısında beklenen VM hatası `-765`, hata programı dizini 1, yürütme sonucu işaretli `-4` ve kullanıcı kodu beklenen program hatasıdır. Başka bir hata, beklenen ret sayılmaz. Hesap verisi, bakiyesi ve sayaç korunmalı, kalıcı olay bulunmamalıdır. Ödeyenin nonce ve ücreti ayrı değerlendirilir. [Thru işlem yürütme kuralları](https://thru.org/docs/spec/runtime/transaction-execution/).
- Bu hatalar yazıdan önce oluşur. Yazma sonrası gerçek geri alma, [C giriş noktasında](../program/trace/program.c) yazının gerçekleştiği ve ardından örneğin olay çağrısının başarısız olduğu bir yürütme izi gerektirir. [Faz 2B ölçütleri](runtime-validation.md) geçerlidir. Yerel adaptörün olay hatasında 18 istemesi VM geri alma kanıtı sağlamaz.

## Bu oturumdaki doğrulama

Ubuntu’da 7 Betanet çevrimdışı testi, 8 uygulama testi, 142 yerel C kontrolü, 3 ABI testi, 4 adaptör testi ve 220 WASM/BigInt çağrısı geçti. Firefox’ta 8 çevrimdışı satır eşleşti. Durum hesabı oluşturulmadan 2. adımın hazırlanması engellendi. Canlı entegrasyon sonuçları için güncel rapora bakın.

```bash
npm test
node --test program/betanet/offline.test.mjs
export THRU_C_SDK_DIR="$PWD/.qa/ubuntu/sdk/c/thru-sdk"
export PATH="$PWD/.qa/ubuntu/host/usr/bin:$PATH"
export LD_LIBRARY_PATH="$PWD/.qa/ubuntu/host/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
make -C program -f host.mk test abi wasm
make -C program -f adapter.mk adapter
```
