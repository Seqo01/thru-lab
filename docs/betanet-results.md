# Thru Trace · Faz 2D Betanet entegrasyon sonuçları

**8/8 işlem kesinleşti.** Son değer **77**, sayaç **7**. Sekiz işlemin toplam tüketimi **301.154 CU**, toplam ücreti **0 ham THRU**. Sekiz hesap durumu ve sekiz olay Node ve Firefox’ta çalıştırılan WASM ile bayt düzeyinde eşleşti.

26 Aralık 2026, 16:37:45 UTC · Thru Betanet · Zincir 2 · `https://rpc.betanet.thru.org`

Hesabın son yazıldığı slot `13859516` oldu. Kesinleşmiş `13860827` slotundaki hesap ile güncel RPC okuması aynı sonucu verdi. Başlangıç değeri 9 olarak korundu.

## Kesinleşmiş işlemler

Geçiş ve olay sütunları değer/sayaç çiftini gösterir. CU, MU ve SU tüketilen hesaplama, bellek ve durum birimleridir. Ücret ham birim cinsindendir. Her işlemde VM hatası, yürütme sonucu ve kullanıcı hata kodu sıfırdı.

| Adım | Çağrı | Ölçülen geçiş | Slot/ofset | CU | MU | SU | Ücret | Çözümlenen olay | Thru Scan |
|---:|---|---|---|---:|---:|---:|---:|---|---|
| 1 | Initialize(9) | yok → 9/0 | 12478415/168 | 38517 | 3 | 1 | 0 | Initialize · 9/0 | [İşlem 1](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet) |
| 2 | Add(1) | 9/0 → 10/1 | 13859129/168 | 37559 | 3 | 0 | 0 | Add · 10/1 | [İşlem 2](https://scan.thru.org/tx/ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u?network=betanet) |
| 3 | Multiply(20) | 10/1 → 200/2 | 13859222/168 | 37525 | 3 | 0 | 0 | Multiply · 200/2 | [İşlem 3](https://scan.thru.org/tx/ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q?network=betanet) |
| 4 | Subtract(29) | 200/2 → 171/3 | 13859269/168 | 37527 | 3 | 0 | 0 | Subtract · 171/3 | [İşlem 4](https://scan.thru.org/tx/tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH?network=betanet) |
| 5 | Reset | 171/3 → 9/4 | 13859314/414 | 37443 | 3 | 0 | 0 | Reset · 9/4 | [İşlem 5](https://scan.thru.org/tx/tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T?network=betanet) |
| 6 | Add(3) | 9/4 → 12/5 | 13859363/168 | 37529 | 3 | 0 | 0 | Add · 12/5 | [İşlem 6](https://scan.thru.org/tx/ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5?network=betanet) |
| 7 | Multiply(5) | 12/5 → 60/6 | 13859435/168 | 37525 | 3 | 0 | 0 | Multiply · 60/6 | [İşlem 7](https://scan.thru.org/tx/tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x?network=betanet) |
| 8 | Add(17) | 60/6 → 77/7 | 13859516/168 | 37529 | 3 | 0 | 0 | Add · 77/7 | [İşlem 8](https://scan.thru.org/tx/tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J?network=betanet) |

Initialize sonrasındaki yedi işlem 262.637 CU tüketti. Dağıtım ve ilk başarısız Initialize denemesi entegrasyon toplamlarına dahil edilmedi.

## İmzalar ve Thru Scan bağlantıları

1. Initialize(9) · [tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH](https://scan.thru.org/tx/tsdrlK_mhgYx0Hq7l5bxxiKx71KVX89vLJsGh-MQohxmvksR0f5klHSvZmqhD3U3rz6VTlFcCucya7uYW5cbGvDCBH?network=betanet)
2. Add(1) · [ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u](https://scan.thru.org/tx/ts4o8Ft-BHa3eeo4RYd_zZ9h8FAJlZTgAcwKBIL5jLIJDGWs3fys4YzX0GVD-vkccWHJMZy4yFOmQ1KzaplfGkCB4u?network=betanet)
3. Multiply(20) · [ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q](https://scan.thru.org/tx/ts6K8B8dCPXAEvPU4sO4tmDiOF0lmV-bzRO_QQPvSg87UzgPX2ViHEb6EVJd2jVKlKDyCR5SpbjW0dxhVPYpUPAx1q?network=betanet)
4. Subtract(29) · [tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH](https://scan.thru.org/tx/tsDhDixfPhSOJcX7gQ7ehTbU3W8j5DPfnrkMZKWSFDoi1djaRYRMjx-P-gx0bZMk-8_10bu3aLT3QZDcTLxejQBCKH?network=betanet)
5. Reset · [tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T](https://scan.thru.org/tx/tsD9JuRySitHAiZWuX4kPmQXO03ZaVgRzByoShtAskaehngV5wzKwugV5qQ-8JQFh_Ty3T_IxxFbtbdkYpnXAuBB2T?network=betanet)
6. Add(3) · [ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5](https://scan.thru.org/tx/ts_HFkv-apcehBz0qZa-mLV3yZKR4avsMrAVgCuyVqFMeZXiwVqD__Rpw324TmlnTV860GvsgRdeTfx0M1d97JCSB5?network=betanet)
7. Multiply(5) · [tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x](https://scan.thru.org/tx/tsYBxVvhFVj3zjcx1_YPvYSs2m4Mty7_wS17VKjJiB0cpm7gZgAKUXEFIDskO5QXN2iMGSha5DKmcKZyWIxNEVAh5x?network=betanet)
8. Add(17) · [tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J](https://scan.thru.org/tx/tsuVrTM0B3v4p3N__wCVG2Z3SuEGgP5ed3aWmXGq_O3Ah-lfa3whPGcEMOoqeT3HTNbP0Ipyp7oIBhD-8cQ_wgAB_J?network=betanet)

## Doğrulama yöntemi

- Her imza, ham işlem gövdesi ve `trace-a` açık anahtarı kullanılarak SDK ile doğrulandı. Sekiz kesinleşmiş RPC makbuzu, yerel imza ve ölçüm kayıtlarıyla karşılaştırıldı.
- Her işlem için bir önceki slot ve işlem slotundaki hesap sürümleri okundu. Hesap sahibi, yetkili, talimat baytları, hesap sırası, slot ve blok ofseti kontrol edildi. Her adımın önceki durumu bir önceki işlemin çıktısıyla eşleşti.
- İlk adımda 25 sıfır baytı, diğer adımlarda önceki zincir durumu WASM girdisi oldu. 58 baytlık hesap ve 37 baytlık tek olay denetlendi. İşlem türü, operand, başlangıç, değer ve sayaç doğrulandı. Firefox’ta sekiz zincir kaydı ayrıca tekrar oynatıldı.
- Beş ek olumsuz senaryo çalıştırılmadı. Yazma sonrası geri alma bu sekiz başarılı işlemin kapsamında değildir.

## Kurulum ve tekrar üretim

- Program tanımlayıcısı `trace-phase2c-betanet-v1`.
- Program `taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V` ve ABI `tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5` yerel baytlarla eşleşti.
- Dağıtım yetkilisi `tavklVuz3qvUGTvrd6M5b4tQByUcYxkztloIaGk2IfKfX_`.
- Test ödeyeni `tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud` ve durum hesabı `tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7`.
- WASM SHA-256 `1e2cb629e619eeaa0b5b8fc1d1a9a427f6880bad9f8f7f86d1b664487364488c`.

Ubuntu proje kökünde `node program/betanet/report.mjs` komutu kayıtlı imzaları kullanarak işlemleri ve hesap geçmişini RPC’den yeniden okur. Ölçüm tablosunu ve `program/build/betanet/browser.html` dosyasını yeniden üretir. Tarayıcı karşılaştırması için bu dosyayı Firefox’ta açın. [Test kılavuzu](live-integration.md).

## Dağıtım kanıtı

Multicall [tsmz1vX7amJwEniRZvQLiBPRejVk9iw1YGR2eiwFfcyjiiXuy7GVufaIb5H0E2-MF9D9Sv7ktF3qBf2okTvzzKDh3d](https://scan.thru.org/tx/tsmz1vX7amJwEniRZvQLiBPRejVk9iw1YGR2eiwFfcyjiiXuy7GVufaIb5H0E2-MF9D9Sv7ktF3qBf2okTvzzKDh3d?network=betanet) programı ve ABI’yi oluşturdu. Slot 12471977, blok ofseti 168, tüketim 2654937 CU, ücret 0 ham birim, VM/sonuç/kullanıcı 0/0/0. Bu işlem sekiz teste dahil değildir.

## İlk Initialize(9) denemesi · başarısız

[tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C](https://scan.thru.org/tx/tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C?network=betanet) · slot/ofset 12475134/168 · VM/sonuç (i64)/kullanıcı -765/-4/15 · CU/MU/SU 36468/1/0 · ücret 0 · olay 0.

Hesap yok → yok. Ödeyen nonce 1 → 2. Kanıt slotu 12474670, yürütmede yaşı 464 slot. [Hata incelemesi ve salt okunur iz komutu](initialize-failure.md).
