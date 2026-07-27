import json
from pathlib import Path
D = Path(__file__).parent
s = json.loads((D / "audit_sample.json").read_text(encoding="utf-8"))
# strip my_verdict to avoid anchoring the auditors
part_tokens = {
 "cable":"NEXANS 13-EBU13G04P cable 4G2,5",
 "rail":"BOSCH-REXROTH 1605-103-31 rail 15x140",
 "valve":"DROPSA 33VIM5020 metering/dosing valve",
 "devicenet":"DeviceNet chain cable (1x2x22AWG)+(1x2x24AWG) 120 Ohm",
 "riepe":"Riepe LPZ/II release-agent spraying unit",
 "motor":"electric motor 63-4P-B14 0,25kW IE2 230/400V",
}
clean = [{"id":x["id"],"part":x["part"],"part_target":part_tokens[x["part"]],
          "url":x["url"],"title":x["title"]} for x in s]
n = len(clean); k = (n+2)//3
for i in range(3):
    chunk = clean[i*k:(i+1)*k]
    (D / f"audit_batch_{i+1}.json").write_text(json.dumps(chunk, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"batch {i+1}: {len(chunk)} items -> audit_batch_{i+1}.json")
