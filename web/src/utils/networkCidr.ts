function isDecimalWithin(value: string, maximum: number, allowLeadingZero = false): boolean {
  if (!value) return false;
  if (!allowLeadingZero && value.length > 1 && value[0] === "0") return false;

  let parsed = 0;
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code < 48 || code > 57) return false;
    parsed = parsed * 10 + code - 48;
    if (parsed > maximum) return false;
  }
  return true;
}

function isIpv4Address(value: string): boolean {
  const octets = value.split(".");
  return octets.length === 4 && octets.every((octet) => isDecimalWithin(octet, 255));
}

function isHexGroup(value: string): boolean {
  if (!value || value.length > 4) return false;
  for (const character of value) {
    const code = character.toLowerCase().charCodeAt(0);
    if (!((code >= 48 && code <= 57) || (code >= 97 && code <= 102))) return false;
  }
  return true;
}

function isIpv6Address(value: string): boolean {
  if (!value.includes(":") || value.includes("%") || value.includes(":::")) return false;

  const compressionIndex = value.indexOf("::");
  const compressed = compressionIndex !== -1;
  if (compressed && value.indexOf("::", compressionIndex + 2) !== -1) return false;

  const left = compressed ? value.slice(0, compressionIndex) : value;
  const right = compressed ? value.slice(compressionIndex + 2) : "";
  const groups = [
    ...(left ? left.split(":") : []),
    ...(right ? right.split(":") : []),
  ];
  if (groups.some((group) => !group)) return false;

  let units = 0;
  for (let index = 0; index < groups.length; index += 1) {
    const group = groups[index];
    if (group.includes(".")) {
      if (index !== groups.length - 1 || !isIpv4Address(group)) return false;
      units += 2;
    } else {
      if (!isHexGroup(group)) return false;
      units += 1;
    }
  }

  return compressed ? units < 8 : units === 8;
}

export function isIpCidr(value: string): boolean {
  const parts = value.trim().split("/");
  if (parts.length > 2 || !parts[0]) return false;

  const address = parts[0];
  const isIpv6 = address.includes(":");
  if (isIpv6 ? !isIpv6Address(address) : !isIpv4Address(address)) return false;

  if (parts.length === 1) return true;
  return isDecimalWithin(parts[1], isIpv6 ? 128 : 32, true);
}
