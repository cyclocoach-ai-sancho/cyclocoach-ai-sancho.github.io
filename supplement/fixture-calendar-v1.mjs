// Test fixtures only. Tomorrow in Europe/Paris keeps the legacy declaration
// in the two-week view even if the CI run crosses Sunday/Monday midnight.
export function fixtureAvailabilityDay(now=Date.now()){
 if(!Number.isFinite(now))throw Error('FIXTURE-DATE');
 const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
 const parts=Object.fromEntries(f.formatToParts(new Date(now)).map(x=>[x.type,x.value]));
 const d=new Date(Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day)+1));
 return d.toISOString().slice(0,10);
}
