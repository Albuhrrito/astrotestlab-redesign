// The questions this dashboard asks PostHog. Only fixed site names and day counts reach the SQL.
export const SITES = {
  astro: {
    host: 'astrotestlab.com',
    steps: [
      "countIf(event='$pageview' and startsWith(properties.$pathname, '/instant-quote')) > 0",
      "countIf(event='quote_test_added') > 0",
      "countIf(event='quote_pdf_created') > 0",
      "countIf(event='quote_email_opened') > 0",
    ],
    outcome: `multiIf(countIf(event in ('quote_pdf_created','quote_email_opened')) > 0, 'quote', countIf(event='contact_clicked') > 0, 'email',
      countIf(event='quote_test_added') > 0, 'price', countIf(event='chill_opened') > 0, 'other_site', pv > 1, 'more', 'one')`,
  },
  chill: {
    host: 'astrocoolinglab.com',
    steps: [
      'true',
      "countIf(event in ('model_used','spec_pdf_opened')) > 0",
      "countIf(event in ('contact_button','contact_clicked','contact_email_opened')) > 0",
      "countIf(event in ('contact_clicked','contact_email_opened')) > 0",
    ],
    outcome: `multiIf(countIf(event in ('contact_email_opened','contact_clicked')) > 0, 'email', countIf(event='spec_pdf_opened') > 0, 'spec',
      countIf(event='model_used') > 0, 'model', countIf(event='contact_button') > 0, 'form', countIf(event='main_site_opened') > 0, 'other_site', pv > 1, 'more', 'one')`,
  },
};
export const RANGES = [7, 30, 90];

export function queries(siteId, days) {
  const s = SITES[siteId], host = `properties.$host = '${s.host}'`;
  const since = (n) => `timestamp >= toStartOfDay(now()) - interval ${n} day`;
  const now = `${host} and ${since(days - 1)}`, view = "event='$pageview'";
  return {
    daily: `select toString(toDate(timestamp)) as d, uniqIf(distinct_id, ${view}) as visitors, countIf(${view}) as views,
        countIf(event='quote_pdf_created') as quotes, countIf(event='spec_pdf_opened') as specs, countIf(event in ('contact_clicked','contact_email_opened','quote_email_opened')) as emails
      from events where ${host} and ${since(days * 2 - 1)} group by d order by d limit 400`,
    visits: `select src, entry, outcome, count() as visits, countIf(q0) as q0, countIf(q1) as q1, countIf(q2) as q2, countIf(q3) as q3 from (
        select properties.$session_id as s, argMinIf(properties.$referring_domain, timestamp, ${view}) as src, argMinIf(properties.$pathname, timestamp, ${view}) as entry,
          countIf(${view}) as pv, ${s.steps.map((q, i) => `${q} as q${i}`).join(', ')}, ${s.outcome} as outcome
        from events where ${now} group by s having pv > 0)
      group by src, entry, outcome order by visits desc limit 400`,
    places: `select toString(properties.city) as city, toString(properties.region) as region, toString(properties.country) as country, any(toFloat(properties.lat)) as lat, any(toFloat(properties.lon)) as lon, uniq(distinct_id) as u
      from events where event='visitor_place' and ${now} and properties.lat is not null group by city, region, country order by u desc, city limit 200`,
    counts: `select k, a, b, n, u from (
        select 'page' as k, toString(properties.$pathname) as a, '' as b, count() as n, uniq(distinct_id) as u from events where ${view} and ${now} group by a
        union all select 'dwell' as k, toString(properties.$prev_pageview_pathname) as a, '' as b, count() as n, toInt(round(ifNull(quantile(0.5)(toFloat(properties.$prev_pageview_duration)), 0))) as u from events where event='$pageleave' and ${now} group by a
        union all select 'hour' as k, toString(toHour(timestamp)) as a, '' as b, count() as n, uniq(distinct_id) as u from events where ${view} and ${now} group by a
        union all select 'device' as k, toString(properties.$device_type) as a, '' as b, count() as n, uniq(distinct_id) as u from events where ${view} and ${now} group by a
        union all select event as k, toString(coalesce(properties.test, properties.part, properties.path, '')) as a, '' as b, count() as n, uniq(distinct_id) as u from events where not startsWith(event, '$') and ${now} group by k, a
        union all select 'last' as k, toString(max(timestamp)) as a, toString(min(timestamp)) as b, countIf(timestamp > now() - interval 30 minute) as n, 0 as u from events where ${view} and ${host}
      ) limit 1000`,
  };
}
