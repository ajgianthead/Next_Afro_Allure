-- Site-wide motion (opening screen, smooth scrolling, view cursor) published
-- on Growth keeps playing if the plan later drops to Starter. New publishes
-- stamp root.props.motionKept; this stamps sites already live on Growth.

update public.web_editors w
   set builder_data = jsonb_set(w.builder_data, '{root,props,motionKept}', 'true'::jsonb, true)
  from public.business_users b
 where b.business_id = w.business_id
   and b.plan_type = 'GROWTH'
   and w.builder_data ? 'root'
   and (
        coalesce(w.builder_data #>> '{root,props,intro}', 'none') <> 'none'
     or coalesce((w.builder_data #>> '{root,props,smoothScroll}')::boolean, false)
     or coalesce((w.builder_data #>> '{root,props,viewCursor}')::boolean, false)
   );
