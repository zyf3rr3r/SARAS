@php
    $symbol = $symbol ?? false;
    $asset = $symbol ? 'saras-symbol-light.svg' : 'saras-full-light.svg';
    $width = $symbol ? 62 : 172;
@endphp
<td style="width: {{ $width }}px; vertical-align: middle;">
    <img width="{{ $width }}" alt="{{ $symbol ? '' : 'SARAS' }}"
         src="data:image/svg+xml;base64,{{ base64_encode(file_get_contents(resource_path('images/code-and-cap/'.$asset))) }}">
</td>
