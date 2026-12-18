-- Staging only. Monotonic room sequence; serialize with draw and candidate operations.
begin;
alter table gacha.rooms add column if not exists shake_sequence bigint not null default 0;
alter table gacha.rooms add column if not exists shake_starts_at timestamptz;
create or replace function gacha.request_room_shake(p_participant_id uuid)
returns jsonb language plpgsql security invoker set search_path=gacha,pg_temp as $$
declare
  r gacha.rooms%rowtype;
  m gacha.participants%rowtype;
  rid uuid;
  t timestamptz;
begin
  select room_id into rid from gacha.participants where id=p_participant_id;
  if not found then raise exception 'not_a_member'; end if;
  select * into r from gacha.rooms where id=rid for update;
  if not found then raise exception 'room_not_found'; end if;
  select * into m from gacha.participants where id=p_participant_id and room_id=rid for update;
  if not found or m.kicked or m.left_at is not null then raise exception 'not_a_member'; end if;
  if r.status <> 'accepting' or r.candidate_count<1 then raise exception 'invalid_state'; end if;
  t=clock_timestamp();
  if r.shake_starts_at is null or t>=r.shake_starts_at+interval '2.3 seconds' then
    update gacha.rooms set shake_sequence=shake_sequence+1,shake_starts_at=t+interval '0.8 seconds'
      where id=rid returning * into r;
  end if;
  return jsonb_build_object('sequence',r.shake_sequence,'startsAt',r.shake_starts_at);
end;
$$;
revoke all on function gacha.request_room_shake(uuid) from public,anon,authenticated;
grant execute on function gacha.request_room_shake(uuid) to service_role;
commit;
