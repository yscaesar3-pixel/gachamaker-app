-- Apply to a staging database with the Stage 01 schema already installed.
-- Existing per-participant normalized duplicate rule is retained.
begin;
create or replace function gacha.add_candidates_v2(p_participant_id uuid,p_texts text[],p_normalized text[])
returns table(candidate_id uuid,candidate_text text)
language plpgsql
security invoker
set search_path = gacha,pg_temp
as $$
declare
  v_room gacha.rooms%rowtype;
  v_member gacha.participants%rowtype;
  v_room_id uuid;
  v_total int;
  v_own int;
  v_n int := coalesce(cardinality(p_texts),0);
begin
  if v_n < 1 or v_n > 30 or cardinality(p_normalized) is distinct from v_n
     or array_ndims(p_texts) is distinct from 1 or array_ndims(p_normalized) is distinct from 1
     or array_lower(p_texts,1) is distinct from 1 or array_lower(p_normalized,1) is distinct from 1 then
    raise exception 'invalid_candidate';
  end if;
  if exists(select 1 from unnest(p_texts) as a(t) where t is null or length(trim(t))=0 or char_length(t)>30 or t ~ E'[\\r\\n]')
     or exists(select 1 from unnest(p_normalized) as a(t) where t is null or length(trim(t))=0) then
    raise exception 'invalid_candidate';
  end if;
  select room_id into v_room_id from gacha.participants where id=p_participant_id;
  if not found then raise exception 'not_a_member'; end if;
  select * into v_room from gacha.rooms where id=v_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  select * into v_member from gacha.participants where id=p_participant_id and room_id=v_room.id for update;
  if not found or v_member.kicked or v_member.left_at is not null then raise exception 'not_a_member'; end if;
  if v_room.status <> 'accepting' then raise exception 'acceptance_closed'; end if;
  select count(*)::int,(count(*) filter (where participant_id=v_member.id))::int into v_total,v_own
  from gacha.candidates where room_id=v_room.id and deleted=false;
  if v_total+v_n>200 then raise exception 'room_candidate_limit'; end if;
  if v_room.max_candidates_per_person is not null and v_own+v_n>v_room.max_candidates_per_person then raise exception 'per_person_limit'; end if;
  if (select count(distinct t) from unnest(p_normalized) as a(t)) <> v_n
     or exists(select 1 from gacha.candidates c where c.room_id=v_room.id and c.participant_id=v_member.id and not c.deleted and c.normalized_text=any(p_normalized)) then
    raise exception 'duplicate_candidate';
  end if;
  return query
    insert into gacha.candidates(room_id,participant_id,text,normalized_text)
    select v_room.id,v_member.id,p_texts[i],p_normalized[i] from generate_subscripts(p_texts,1) as x(i)
    returning id,text;
  update gacha.rooms set candidate_count=candidate_count+v_n where id=v_room.id;
end;
$$;
revoke all on function gacha.add_candidates_v2(uuid,text[],text[]) from public,anon,authenticated;
grant execute on function gacha.add_candidates_v2(uuid,text[],text[]) to service_role;
commit;
