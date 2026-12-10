<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.ts';

	let { status }: { status: 'pending' | 'approved' | 'rejected' | 'delisted' } = $props();
	const labels = {
		pending: 'In review',
		approved: 'Listed',
		rejected: 'Rejected',
		delisted: 'Not listed'
	};
</script>

<Badge
	variant={status === 'approved' ? 'secondary' : status === 'rejected' ? 'destructive' : 'outline'}
>
	{labels[status]}
</Badge>
