<script lang="ts">
    // The "DQ" pill that marks the check that disqualifies the card. Its user sets the display (block or
    // inline-block) and any margin through `class`.
    interface Props {
        class?: string
        dataCy?: string
    }
    let { class: className = '', dataCy }: Props = $props()
</script>

<!-- The white border sets the pill off the row's red tint. -->
<span data-cy={dataCy} class="{className} w-fit whitespace-nowrap rounded-full border-[1.5px] border-destructive-foreground bg-destructive px-0.5 py-px mono text-xs leading-none font-bold text-destructive-foreground">
    <span aria-hidden="true">DQ</span><span class="sr-only">Disqualified</span>
</span>
