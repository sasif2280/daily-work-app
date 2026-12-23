export function today() {
  return new Date().toLocaleDateString("en-CA");
}

export function currentMonth() {
  return today().slice(0, 7);
}

export function formatWorkDate(value) {
  const [year, month, day] = String(value).slice(0, 10).split("-");
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}
